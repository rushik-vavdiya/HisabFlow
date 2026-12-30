import mongoose from "mongoose";
import { Transaction, Category } from "../models/Transaction.js";
import { TRANSACTION_TYPES } from "../config/constants.js";
import { apiError } from "../utils/api.js";
import { audit, runFinancial } from "../utils/db.js";
import { dayKey, toDay } from "../utils/dates.js";
import { CategoryRule } from "../models/Planning.js";
import { paginate, parseSort, searchRegex } from "../utils/query.js";
import { findAccount, findAttachment, methodForAccount, postEntry, reverseEntry } from "./ledgerService.js";
import { enforceLimit, getSubscription } from "./subscriptionService.js";
import { checkBudgets } from "./budgetService.js";

const POPULATE = [
  { path: "account", select: "name type" },
  { path: "toAccount", select: "name type" },
  { path: "createdBy", select: "name" },
];

// Entries created by loans or bills must be changed from those modules
const isManual = (t) => !t.loan && !t.bill && !t.invoice && !t.goal && ["income", "expense", "transfer", "deposit", "withdrawal"].includes(t.type);

const buildFilter = (ctx, query) => {
  const filter = { workspace: ctx.workspaceId };
  if (query.tag) filter.tags = query.tag;
  if (query.minAmount !== undefined || query.maxAmount !== undefined) {
    filter.amount = { ...(query.minAmount !== undefined && { $gte: query.minAmount }), ...(query.maxAmount !== undefined && { $lte: query.maxAmount }) };
  }
  if (query.type) filter.type = query.type;
  if (query.classification) filter.classification = query.classification;
  if (query.direction) filter.direction = query.direction;
  if (query.category) filter.category = query.category;
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;
  if (query.from || query.to) {
    filter.date = { ...(query.from && { $gte: toDay(query.from) }), ...(query.to && { $lte: toDay(query.to) }) };
  }
  if (query.hideReversed) {
    filter.isReversal = false;
    filter.reversedBy = { $exists: false };
  }
  const and = [];
  if (query.account) {
    const accountId = new mongoose.Types.ObjectId(query.account);
    and.push({ $or: [{ account: accountId }, { toAccount: accountId }] });
  }
  if (query.search) {
    const regex = searchRegex(query.search);
    and.push({ $or: [{ description: regex }, { category: regex }, { subcategory: regex }, { source: regex }, { referenceNumber: regex }, { tags: regex }] });
  }
  if (and.length) filter.$and = and;
  return filter;
};

export const listTransactions = async (ctx, query) => {
  const filter = buildFilter(ctx, query);

  const sort = parseSort(query.sort, ["date", "amount", "createdAt", "category"], { date: -1, createdAt: -1 });
  const { page = 1, limit = 20 } = query;
  const [items, [totals]] = await Promise.all([
    Transaction.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate(POPULATE),
    // One pass over the matches gives both the count and the totals
    Transaction.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          income: { $sum: { $cond: [{ $eq: ["$classification", "income"] }, "$signedAmount", 0] } },
          expense: { $sum: { $cond: [{ $eq: ["$classification", "expense"] }, "$signedAmount", 0] } },
        },
      },
    ]),
  ]);
  const total = totals?.count || 0;
  return { items, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)), totals: { income: totals?.income || 0, expense: totals?.expense || 0 } };
};

const findTransaction = async (ctx, id, session) => {
  const transaction = await Transaction.findOne({ _id: id, workspace: ctx.workspaceId }).session(session || null);
  if (!transaction) throw apiError(404, "Transaction not found");
  return transaction;
};

export const getTransaction = async (ctx, id) => {
  const transaction = await findTransaction(ctx, id);
  await transaction.populate(POPULATE);
  return { ...transaction.toJSON(), editable: isManual(transaction) && !transaction.isReversal && !transaction.reversedBy };
};

// Builds a manual income or expense entry
const buildManualEntry = async (ctx, data, session) => {
  const account = await findAccount(ctx.workspaceId, data.account, session);
  if (data.type === "income" && account.type === "credit_card") throw apiError(400, "Income cannot be added to a credit card");
  const { attachmentId, ...fields } = data;
  return {
    ...fields,
    direction: data.type === "income" ? "in" : "out",
    attachment: await findAttachment(ctx.workspaceId, attachmentId, session),
  };
};

export const createTransaction = async (ctx, data) => {
  const result = await runFinancial(ctx, "transaction.create", async (session) => {
    await enforceLimit(ctx.workspaceId, "transactionsPerMonth", session);
    return postEntry(ctx, await buildManualEntry(ctx, data, session), session);
  });
  if (data.type === "expense") await checkBudgets(ctx.workspaceId, data.date);
  return result;
};

// Editing reverses the old entry and posts a corrected one
export const correctTransaction = async (ctx, id, data) => {
  const result = await runFinancial(ctx, `transaction.correct.${id}`, async (session) => {
    const original = await findTransaction(ctx, id, session);
    if (!isManual(original) || !["income", "expense"].includes(original.type)) throw apiError(400, "This transaction cannot be edited here");
    const entry = await buildManualEntry(ctx, { ...data, type: original.type }, session);
    if (!data.attachmentId && original.attachment) entry.attachment = original.attachment.toObject();

    // Post the new income before reversing the old one so balances stay valid
    let corrected;
    if (original.type === "income") {
      corrected = await postEntry(ctx, { ...entry, correctionOf: original._id }, session);
      await reverseEntry(ctx, original, "Correction", session);
    } else {
      await reverseEntry(ctx, original, "Correction", session);
      corrected = await postEntry(ctx, { ...entry, correctionOf: original._id }, session);
    }
    await audit(ctx, "transaction.corrected", "Transaction", original._id, { replacement: corrected._id }, session);
    return corrected;
  });
  if (TRANSACTION_TYPES[result.type] === "expense") await checkBudgets(ctx.workspaceId, data.date);
  return result;
};

export const reverseTransaction = (ctx, id, reason) =>
  runFinancial(ctx, `transaction.reverse.${id}`, async (session) => {
    const original = await findTransaction(ctx, id, session);
    if (!isManual(original)) throw apiError(400, "This transaction is linked to another module and cannot be reversed here");
    const reversal = await reverseEntry(ctx, original, reason, session);
    await audit(ctx, "transaction.reversed", "Transaction", original._id, { reason }, session);
    return reversal;
  });

// Quotes a CSV cell and neutralises spreadsheet formulas
const csvCell = (value) => {
  let cell = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  return /[",\n\r]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
};

export const exportTransactionsCsv = async (ctx, query) => {
  const sort = parseSort(query.sort, ["date", "amount", "createdAt", "category"], { date: -1, createdAt: -1 });
  const rows = await Transaction.find(buildFilter(ctx, query)).sort(sort).limit(10000).populate("account toAccount", "name");
  const header = ["date", "type", "direction", "amount", "account", "to_account", "category", "subcategory", "source", "payment_method", "description", "reference", "tags"];
  const lines = rows.map((t) => [
    dayKey(t.date), t.type, t.direction, (t.amount / 100).toFixed(2), t.account?.name, t.toAccount?.name, t.category,
    t.subcategory, t.source, t.paymentMethod, t.description, t.referenceNumber, (t.tags || []).join("|"),
  ].map(csvCell).join(","));
  return [header.join(","), ...lines].join("\r\n");
};

export const listTags = async (ctx) => (await Transaction.distinct("tags", { workspace: ctx.workspaceId })).sort();

// Posts a batch of imported rows atomically, skipping rows already in the ledger
export const importTransactions = async (ctx, { account: accountId, rows }) => {
  const { plan } = await getSubscription(ctx.workspaceId);
  const rules = plan.access?.includes("automation") ? await CategoryRule.find({ workspace: ctx.workspaceId, isActive: true }).sort({ createdAt: 1 }) : [];
  const result = await runFinancial(ctx, "transaction.import", async (session) => {
    const account = await findAccount(ctx.workspaceId, accountId, session);
    const ordered = [...rows].sort((a, b) => a.date.localeCompare(b.date) || (a.type === b.type ? 0 : a.type === "income" ? -1 : 1));
    const existing = await Transaction.find({
      workspace: ctx.workspaceId, account: account._id, isReversal: false, reversedBy: { $exists: false },
      date: { $gte: toDay(ordered[0].date), $lte: toDay(ordered[ordered.length - 1].date) },
    }).select("date type amount description").session(session).lean();
    const keyOf = (t) => `${dayKey(t.date)}|${t.type}|${t.amount}|${(t.description || "").toLowerCase()}`;
    const seen = new Map();
    for (const t of existing) seen.set(keyOf(t), (seen.get(keyOf(t)) || 0) + 1);

    let imported = 0;
    let skipped = 0;
    for (const row of ordered) {
      const key = keyOf(row);
      if (seen.get(key)) {
        seen.set(key, seen.get(key) - 1);
        skipped += 1;
        continue;
      }
      const haystack = `${row.description} ${row.source}`.toLowerCase();
      const rule = rules.find((r) => r.kind === row.type && haystack.includes(r.keyword.toLowerCase()));
      await enforceLimit(ctx.workspaceId, "transactionsPerMonth", session);
      await postEntry(ctx, await buildManualEntry(ctx, {
        ...row,
        account: account._id,
        category: row.category || rule?.category || (row.type === "income" ? "Other income" : "Other expenses"),
        tags: rule ? [...rule.tags] : [],
        paymentMethod: methodForAccount(account),
      }, session), session);
      imported += 1;
    }
    await audit(ctx, "transaction.imported", "Account", account._id, { imported, skipped }, session);
    return { imported, skipped };
  });
  const months = new Set(rows.filter((r) => r.type === "expense").map((r) => r.date.slice(0, 7)));
  for (const month of months) await checkBudgets(ctx.workspaceId, `${month}-01`);
  return result;
};

export const listCategories = (ctx, kind) => Category.find({ workspace: ctx.workspaceId, ...(kind && { kind }) }).sort({ kind: 1, name: 1 });

export const createCategory = (ctx, data) => Category.create({ ...data, workspace: ctx.workspaceId });

export const updateCategory = async (ctx, id, data) => {
  const category = await Category.findOneAndUpdate({ _id: id, workspace: ctx.workspaceId }, data, { returnDocument: "after", runValidators: true });
  if (!category) throw apiError(404, "Category not found");
  return category;
};

export const deleteCategory = async (ctx, id) => {
  const category = await Category.findOneAndDelete({ _id: id, workspace: ctx.workspaceId, isDefault: false });
  if (!category) throw apiError(400, "Only custom categories can be deleted");
  return { id };
};

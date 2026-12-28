import { Goal, Contact, Invoice, Counter, CategoryRule } from "../models/Planning.js";
import { Transaction } from "../models/Transaction.js";
import { Bill } from "../models/Bill.js";
import { apiError } from "../utils/api.js";
import { audit, createOne, runFinancial } from "../utils/db.js";
import { diffDays, toDay, today } from "../utils/dates.js";
import { Decimal, formatMoney, roundPaise, sumPaise } from "../utils/money.js";
import { paginate, parseSort, searchRegex } from "../utils/query.js";
import { findAccount, methodForAccount, postEntry } from "./ledgerService.js";
import { enforceLimit } from "./subscriptionService.js";
import { notify } from "./notificationService.js";

const findIn = async (Model, ctx, id, name, session) => {
  const doc = await Model.findOne({ _id: id, workspace: ctx.workspaceId }).session(session || null);
  if (!doc) throw apiError(404, `${name} not found`);
  return doc;
};

const liquidAccount = async (ctx, id, session) => {
  const account = await findAccount(ctx.workspaceId, id, session);
  if (account.type === "credit_card") throw apiError(400, "Choose a bank, cash or wallet account");
  return account;
};

/* Goals */

export const presentGoal = (goal) => {
  const data = goal.toJSON();
  const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
  const daysLeft = diffDays(goal.targetDate, today());
  const monthsLeft = Math.max(1, Math.ceil(daysLeft / 30));
  const total = Math.max(1, diffDays(goal.targetDate, toDay(goal.createdAt)));
  const elapsed = Math.min(1, Math.max(0, (total - daysLeft) / total));
  const progress = Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100));
  return {
    ...data,
    remaining,
    daysLeft,
    progress,
    monthlyNeeded: remaining ? Math.ceil(remaining / monthsLeft) : 0,
    onTrack: goal.status !== "active" || (daysLeft >= 0 && goal.savedAmount >= goal.targetAmount * elapsed * 0.9),
  };
};

export const listGoals = async (ctx) => {
  const goals = await Goal.find({ workspace: ctx.workspaceId }).sort({ targetDate: 1 }).populate("account", "name type");
  const items = goals.map(presentGoal);
  const live = items.filter((g) => g.status !== "archived");
  return {
    items,
    totals: {
      saved: sumPaise(live, (g) => g.savedAmount),
      target: sumPaise(live, (g) => g.targetAmount),
      monthlyNeeded: sumPaise(live.filter((g) => g.status === "active"), (g) => g.monthlyNeeded),
      achieved: live.filter((g) => g.status === "achieved").length,
    },
  };
};

export const createGoal = async (ctx, data) => {
  if (data.account) await liquidAccount(ctx, data.account);
  const goal = await Goal.create({ ...data, targetDate: toDay(data.targetDate), workspace: ctx.workspaceId, createdBy: ctx.userId });
  await audit(ctx, "goal.created", "Goal", goal._id, { name: goal.name });
  return presentGoal(goal);
};

const syncGoalStatus = (goal) => {
  if (goal.status !== "archived") goal.status = goal.savedAmount >= goal.targetAmount ? "achieved" : "active";
};

export const updateGoal = async (ctx, id, data) => {
  const goal = await findIn(Goal, ctx, id, "Goal");
  if (data.account) await liquidAccount(ctx, data.account);
  Object.assign(goal, data);
  if (data.targetDate) goal.targetDate = toDay(data.targetDate);
  syncGoalStatus(goal);
  await goal.save();
  await audit(ctx, "goal.updated", "Goal", goal._id, data);
  return presentGoal(goal);
};

export const deleteGoal = async (ctx, id) => {
  const goal = await findIn(Goal, ctx, id, "Goal");
  if (goal.contributions.some((c) => c.transaction)) throw apiError(400, "This goal has linked transfers. Archive it instead.");
  await goal.deleteOne();
  await audit(ctx, "goal.deleted", "Goal", goal._id, { name: goal.name });
  return { id };
};

// Adds or removes savings; optionally transfers the money to or from the goal account
export const contributeToGoal = async (ctx, id, data) => {
  const result = await runFinancial(ctx, `goal.contribute.${id}`, async (session) => {
    const goal = await findIn(Goal, ctx, id, "Goal", session);
    if (goal.status === "archived") throw apiError(400, "This goal is archived");
    const deposit = data.kind === "deposit";
    if (!deposit && data.amount > goal.savedAmount) throw apiError(400, "You cannot withdraw more than is saved");

    let transaction;
    if (data.fromAccount) {
      if (!goal.account) throw apiError(400, "Link an account to this goal before transferring money");
      if (String(goal.account) === String(data.fromAccount)) throw apiError(400, "Choose an account other than the goal account");
      const other = await liquidAccount(ctx, data.fromAccount, session);
      const target = await liquidAccount(ctx, goal.account, session);
      const [from, to] = deposit ? [other, target] : [target, other];
      transaction = await postEntry(ctx, {
        type: "transfer", direction: "out", amount: data.amount, account: from._id, toAccount: to._id,
        category: "Savings goal", paymentMethod: methodForAccount(from), date: data.date,
        description: data.note || `${deposit ? "Saved for" : "Withdrawn from"} ${goal.name}`, goal: goal._id,
      }, session);
    }
    goal.savedAmount += deposit ? data.amount : -data.amount;
    goal.contributions.push({ amount: data.amount, kind: data.kind, date: toDay(data.date), note: data.note, transaction: transaction?._id, createdBy: ctx.userId });
    syncGoalStatus(goal);
    await goal.save({ session });
    await audit(ctx, `goal.${data.kind}`, "Goal", goal._id, { amount: data.amount }, session);
    return presentGoal(goal);
  });
  if (result.status === "achieved") {
    await notify(ctx.workspaceId, {
      type: "goal", title: `Goal reached: ${result.name}`, message: `You saved ${formatMoney(result.savedAmount)}.`,
      link: "/goals", dedupeKey: `goal:${id}:${result.targetAmount}`,
    });
  }
  return result;
};

/* Contacts */

const exactName = (name) => new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

export const listContacts = async (ctx) => {
  const workspace = ctx.workspaceId;
  const [contacts, invoices, bills, flows] = await Promise.all([
    Contact.find({ workspace }).sort({ name: 1 }),
    Invoice.find({ workspace, status: { $in: ["unpaid", "partial"] } }).select("contact total paidAmount").lean(),
    Bill.find({ workspace, status: { $in: ["unpaid", "partial"] }, vendor: { $ne: "" } }).select("vendor amount paidAmount").lean(),
    Transaction.aggregate([
      { $match: { workspace, source: { $ne: "" }, classification: { $in: ["income", "expense"] } } },
      { $group: { _id: { source: { $toLower: "$source" }, kind: "$classification" }, total: { $sum: "$signedAmount" } } },
    ]),
  ]);
  return contacts.map((contact) => {
    const key = contact.name.toLowerCase();
    const flow = (kind) => flows.find((f) => f._id.source === key && f._id.kind === kind)?.total || 0;
    return {
      ...contact.toJSON(),
      receivable: sumPaise(invoices.filter((i) => String(i.contact) === String(contact._id)), (i) => i.total - i.paidAmount),
      payable: sumPaise(bills.filter((b) => b.vendor.toLowerCase() === key), (b) => b.amount - b.paidAmount),
      received: flow("income"),
      spent: flow("expense"),
    };
  });
};

export const getContact = async (ctx, id) => {
  const contact = await findIn(Contact, ctx, id, "Contact");
  const name = exactName(contact.name);
  const [invoices, transactions] = await Promise.all([
    Invoice.find({ workspace: ctx.workspaceId, contact: contact._id }).sort({ issueDate: -1 }).limit(50),
    Transaction.find({ workspace: ctx.workspaceId, source: name, isReversal: false, reversedBy: { $exists: false } })
      .sort({ date: -1 }).limit(50).populate("account toAccount", "name type"),
  ]);
  return { contact, invoices: invoices.map(presentInvoice), transactions };
};

export const createContact = async (ctx, data) => {
  const contact = await Contact.create({ ...data, workspace: ctx.workspaceId, createdBy: ctx.userId });
  await audit(ctx, "contact.created", "Contact", contact._id, { name: contact.name });
  return contact;
};

export const updateContact = async (ctx, id, data) => {
  const contact = await findIn(Contact, ctx, id, "Contact");
  Object.assign(contact, data);
  await contact.save();
  return contact;
};

export const deleteContact = async (ctx, id) => {
  const contact = await findIn(Contact, ctx, id, "Contact");
  if (await Invoice.exists({ workspace: ctx.workspaceId, contact: contact._id })) throw apiError(400, "This contact has invoices and cannot be deleted");
  await contact.deleteOne();
  await audit(ctx, "contact.deleted", "Contact", contact._id, { name: contact.name });
  return { id };
};

/* Invoices */

export const presentInvoice = (invoice) => {
  const data = invoice.toJSON();
  data.remainingAmount = invoice.total - invoice.paidAmount;
  data.displayStatus = ["unpaid", "partial"].includes(invoice.status) && invoice.dueDate < today() ? "overdue" : invoice.status;
  return data;
};

export const priceInvoice = ({ items, discount = 0, taxPercent = 0 }) => {
  const lines = items.map((item) => ({ ...item, amount: roundPaise(new Decimal(item.unitPrice).times(item.quantity)) }));
  const subtotal = sumPaise(lines, (l) => l.amount);
  if (discount >= subtotal) throw apiError(400, "Discount must be less than the subtotal");
  const taxable = subtotal - discount;
  const taxAmount = roundPaise(new Decimal(taxable).times(taxPercent).div(100));
  const total = taxable + taxAmount;
  if (!Number.isSafeInteger(total) || total > 1e13) throw apiError(400, "Invoice total is too large");
  return { items: lines, subtotal, taxAmount, total };
};

export const listInvoices = async (ctx, query) => {
  const filter = { workspace: ctx.workspaceId };
  if (query.contact) filter.contact = query.contact;
  if (query.status === "overdue") Object.assign(filter, { status: { $in: ["unpaid", "partial"] }, dueDate: { $lt: today() } });
  else if (query.status) filter.status = query.status;
  if (query.search) {
    const regex = searchRegex(query.search);
    const contacts = await Contact.find({ workspace: ctx.workspaceId, name: regex }).distinct("_id");
    filter.$or = [{ number: regex }, { contact: { $in: contacts } }];
  }
  const [result, open] = await Promise.all([
    paginate(Invoice, filter, { ...query, sort: parseSort(query.sort, ["dueDate", "issueDate", "total"], { issueDate: -1, createdAt: -1 }) }, [{ path: "contact", select: "name" }]),
    Invoice.find({ workspace: ctx.workspaceId, status: { $in: ["unpaid", "partial", "paid"] } }).select("total paidAmount dueDate status").lean(),
  ]);
  const due = open.filter((i) => i.status !== "paid");
  return {
    ...result,
    items: result.items.map(presentInvoice),
    totals: {
      outstanding: sumPaise(due, (i) => i.total - i.paidAmount),
      overdue: sumPaise(due.filter((i) => i.dueDate < today()), (i) => i.total - i.paidAmount),
      collected: sumPaise(open, (i) => i.paidAmount),
    },
  };
};

export const getInvoice = async (ctx, id) => {
  const invoice = await findIn(Invoice, ctx, id, "Invoice");
  await invoice.populate([{ path: "contact" }, { path: "payments.account", select: "name type" }]);
  return presentInvoice(invoice);
};

export const createInvoice = (ctx, data) =>
  runFinancial(ctx, "invoice.create", async (session) => {
    await findIn(Contact, ctx, data.contact, "Contact", session);
    const { draft, ...fields } = data;
    const counter = await Counter.findOneAndUpdate(
      { workspace: ctx.workspaceId, name: "invoice" }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after", session }
    );
    const invoice = await createOne(Invoice, {
      ...fields,
      ...priceInvoice(fields),
      number: `INV-${String(counter.value).padStart(4, "0")}`,
      issueDate: toDay(fields.issueDate),
      dueDate: toDay(fields.dueDate),
      status: draft ? "draft" : "unpaid",
      workspace: ctx.workspaceId,
      createdBy: ctx.userId,
    }, session);
    await audit(ctx, "invoice.created", "Invoice", invoice._id, { number: invoice.number, total: invoice.total }, session);
    return presentInvoice(invoice);
  });

export const updateInvoice = async (ctx, id, data) => {
  const invoice = await findIn(Invoice, ctx, id, "Invoice");
  if (!["draft", "unpaid"].includes(invoice.status) || invoice.paidAmount > 0) throw apiError(400, "Only unpaid invoices can be edited");
  await findIn(Contact, ctx, data.contact, "Contact");
  const { draft, ...fields } = data;
  const updated = await Invoice.findOneAndUpdate(
    { _id: invoice._id, workspace: ctx.workspaceId, paidAmount: 0, status: invoice.status },
    { ...fields, ...priceInvoice(fields), issueDate: toDay(fields.issueDate), dueDate: toDay(fields.dueDate), status: draft ? "draft" : "unpaid" },
    { returnDocument: "after", runValidators: true }
  );
  if (!updated) throw apiError(409, "This invoice changed. Reload and try again.");
  await audit(ctx, "invoice.updated", "Invoice", invoice._id, { number: invoice.number });
  return presentInvoice(updated);
};

export const issueInvoice = async (ctx, id) => {
  const invoice = await findIn(Invoice, ctx, id, "Invoice");
  if (invoice.status !== "draft") throw apiError(400, "Only drafts can be issued");
  invoice.status = "unpaid";
  await invoice.save();
  await audit(ctx, "invoice.issued", "Invoice", invoice._id, { number: invoice.number });
  return presentInvoice(invoice);
};

export const cancelInvoice = (ctx, id) =>
  runFinancial(ctx, `invoice.cancel.${id}`, async (session) => {
    const invoice = await findIn(Invoice, ctx, id, "Invoice", session);
    if (invoice.paidAmount > 0 || invoice.status === "cancelled") throw apiError(400, "This invoice cannot be cancelled");
    invoice.status = "cancelled";
    await invoice.save({ session });
    await audit(ctx, "invoice.cancelled", "Invoice", invoice._id, { number: invoice.number }, session);
    return presentInvoice(invoice);
  });

// Records money received against an invoice as income
export const payInvoice = (ctx, id, data) =>
  runFinancial(ctx, `invoice.pay.${id}`, async (session) => {
    const invoice = await findIn(Invoice, ctx, id, "Invoice", session);
    if (!["unpaid", "partial"].includes(invoice.status)) throw apiError(400, "This invoice is not open for payment");
    if (data.amount > invoice.total - invoice.paidAmount) throw apiError(400, "Payment is more than the remaining amount");
    await liquidAccount(ctx, data.account, session);
    await enforceLimit(ctx.workspaceId, "transactionsPerMonth", session);
    const contact = await findIn(Contact, ctx, invoice.contact, "Contact", session);
    const transaction = await postEntry(ctx, {
      type: "income", direction: "in", amount: data.amount, account: data.account, category: invoice.category,
      source: contact.name, paymentMethod: data.paymentMethod, date: data.date,
      description: `Payment for ${invoice.number}`, referenceNumber: data.referenceNumber || invoice.number, invoice: invoice._id,
    }, session);
    invoice.paidAmount += data.amount;
    invoice.status = invoice.paidAmount === invoice.total ? "paid" : "partial";
    invoice.payments.push({ amount: data.amount, date: toDay(data.date), account: data.account, paymentMethod: data.paymentMethod, transaction: transaction._id, createdBy: ctx.userId });
    await invoice.save({ session });
    await audit(ctx, "invoice.paid", "Invoice", invoice._id, { amount: data.amount }, session);
    return presentInvoice(invoice);
  });

/* Category rules */

export const listRules = (ctx) => CategoryRule.find({ workspace: ctx.workspaceId }).sort({ createdAt: 1 });
export const createRule = (ctx, data) => CategoryRule.create({ ...data, workspace: ctx.workspaceId, createdBy: ctx.userId });
export const updateRule = async (ctx, id, data) => {
  const rule = await findIn(CategoryRule, ctx, id, "Rule");
  Object.assign(rule, data);
  return rule.save();
};
export const deleteRule = async (ctx, id) => {
  const rule = await findIn(CategoryRule, ctx, id, "Rule");
  await rule.deleteOne();
  return { id };
};

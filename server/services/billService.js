import { Bill } from "../models/Bill.js";
import { apiError } from "../utils/api.js";
import { audit, createOne, runFinancial } from "../utils/db.js";
import { addDays, toDay, today } from "../utils/dates.js";
import { paginate, parseSort, searchRegex } from "../utils/query.js";
import { findAccount, findAttachment, postEntry } from "./ledgerService.js";
import { postCardPayment } from "./creditCardService.js";
import { enforceLimit } from "./subscriptionService.js";
import { checkBudgets } from "./budgetService.js";

const BILL_CATEGORIES = {
  electricity: "Electricity", internet: "Internet", mobile: "Internet", rent: "Rent", subscription: "Subscriptions",
  insurance: "Insurance", school_fees: "Education", vendor: "Vendor payments", custom: "Other expenses", credit_card: "Credit card payment",
};

// Adds remaining amount and overdue state
export const presentBill = (bill) => {
  const data = bill.toJSON();
  data.remainingAmount = bill.amount - bill.paidAmount;
  data.displayStatus = ["unpaid", "partial"].includes(bill.status) && bill.dueDate < today() ? "overdue" : bill.status;
  return data;
};

const findBill = async (ctx, id, session) => {
  const bill = await Bill.findOne({ _id: id, workspace: ctx.workspaceId }).session(session || null);
  if (!bill) throw apiError(404, "Bill not found");
  return bill;
};

export const listBills = async (ctx, query) => {
  const filter = { workspace: ctx.workspaceId };
  if (query.type) filter.type = query.type;
  if (query.status === "overdue") Object.assign(filter, { status: { $in: ["unpaid", "partial"] }, dueDate: { $lt: today() } });
  else if (query.status) filter.status = query.status;
  if (query.search) filter.$or = [{ name: searchRegex(query.search) }, { vendor: searchRegex(query.search) }];
  const [result, open] = await Promise.all([
    paginate(Bill, filter, { ...query, sort: parseSort(query.sort, ["dueDate", "amount", "name"], { dueDate: 1 }) }),
    Bill.find({ workspace: ctx.workspaceId, status: { $in: ["unpaid", "partial"] } }).select("amount paidAmount dueDate").lean(),
  ]);
  const owed = (list) => list.reduce((sum, b) => sum + b.amount - b.paidAmount, 0);
  const totals = {
    outstanding: owed(open),
    overdue: owed(open.filter((b) => b.dueDate < today())),
    dueSoon: owed(open.filter((b) => b.dueDate >= today() && b.dueDate <= addDays(today(), 7))),
    openCount: open.length,
  };
  return { ...result, items: result.items.map(presentBill), totals };
};

export const getBill = async (ctx, id) => {
  const bill = await findBill(ctx, id);
  await bill.populate([{ path: "payments.account", select: "name type" }, { path: "creditCard", select: "name" }]);
  return presentBill(bill);
};

// Creates a bill record; no expense exists until it is paid
export const insertBill = async (ctx, data, session) => {
  await enforceLimit(ctx.workspaceId, "bills", session);
  const { attachmentId, ...fields } = data;
  if (fields.type === "credit_card") {
    const card = await findAccount(ctx.workspaceId, fields.creditCard, session);
    if (card.type !== "credit_card") throw apiError(400, "Select a credit card for this bill");
  } else {
    delete fields.creditCard;
  }
  return createOne(Bill, {
    ...fields,
    category: fields.category || BILL_CATEGORIES[fields.type],
    dueDate: toDay(fields.dueDate),
    attachment: await findAttachment(ctx.workspaceId, attachmentId, session),
    workspace: ctx.workspaceId,
    createdBy: ctx.userId,
  }, session);
};

export const createBill = (ctx, data) =>
  runFinancial(ctx, "bill.create", async (session) => presentBill(await insertBill(ctx, data, session)));

export const updateBill = async (ctx, id, data) => {
  const bill = await findBill(ctx, id);
  if (bill.status === "paid" || bill.status === "cancelled") throw apiError(400, "This bill can no longer be edited");
  const { attachmentId, ...fields } = data;
  if (fields.amount !== undefined && fields.amount <= bill.paidAmount) throw apiError(400, "Bill amount must be more than what is already paid");
  Object.assign(bill, fields, fields.dueDate ? { dueDate: toDay(fields.dueDate) } : {});
  if (attachmentId) bill.attachment = await findAttachment(ctx.workspaceId, attachmentId);
  await bill.save();
  await audit(ctx, "bill.updated", "Bill", bill._id, data);
  return presentBill(bill);
};

export const cancelBill = async (ctx, id) => {
  const bill = await findBill(ctx, id);
  if (bill.paidAmount > 0) throw apiError(400, "A bill with payments cannot be cancelled");
  bill.status = "cancelled";
  await bill.save();
  await audit(ctx, "bill.cancelled", "Bill", bill._id);
  return presentBill(bill);
};

// Pays all or part of a bill and records exactly one ledger entry
export const payBill = async (ctx, id, data) => {
  const result = await runFinancial(ctx, `bill.pay.${id}`, async (session) => {
    const bill = await findBill(ctx, id, session);
    if (!["unpaid", "partial"].includes(bill.status)) throw apiError(400, "This bill is not open");
    const remaining = bill.amount - bill.paidAmount;
    if (data.amount > remaining) throw apiError(400, "Payment is more than the remaining bill amount");

    const transaction = bill.type === "credit_card"
      ? await postCardPayment(ctx, bill.creditCard, data, session, { bill: bill._id })
      : await postEntry(ctx, {
          type: "expense",
          direction: "out",
          amount: data.amount,
          account: data.account,
          category: bill.category,
          source: bill.vendor,
          paymentMethod: data.paymentMethod,
          date: data.date,
          description: `Bill payment: ${bill.name}`,
          referenceNumber: data.referenceNumber,
          bill: bill._id,
        }, session);

    bill.paidAmount += data.amount;
    bill.status = bill.paidAmount === bill.amount ? "paid" : "partial";
    bill.payments.push({ amount: data.amount, date: toDay(data.date), account: data.account, paymentMethod: data.paymentMethod, transaction: transaction._id, createdBy: ctx.userId });
    await bill.save({ session });
    return presentBill(bill);
  });
  if (result.type !== "credit_card") await checkBudgets(ctx.workspaceId, data.date);
  return result;
};

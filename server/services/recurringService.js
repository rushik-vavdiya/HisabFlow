import { Recurring } from "../models/Recurring.js";
import { Installment } from "../models/Loan.js";
import { Idempotency } from "../models/Audit.js";
import { apiError } from "../utils/api.js";
import { audit, runFinancial } from "../utils/db.js";
import { dayKey, occurrenceDate, toDay, today } from "../utils/dates.js";
import { logger } from "../config/logger.js";
import { findAccount, postEntry } from "./ledgerService.js";
import { insertBill } from "./billService.js";
import { findLoan, OPEN_STATUSES } from "./loanService.js";
import { payInstallment } from "./emiService.js";
import { notify } from "./notificationService.js";
import { checkBudgets } from "./budgetService.js";

export const listRecurring = (ctx) =>
  Recurring.find({ workspace: ctx.workspaceId }).populate("account", "name").populate("loan", "name").sort({ nextRunDate: 1 });

export const createRecurring = async (ctx, data) => {
  if (data.account) {
    const account = await findAccount(ctx.workspaceId, data.account);
    if (account.type === "credit_card" && data.kind !== "expense") throw apiError(400, "Choose a bank, cash or wallet account");
  }
  if (data.loan) await findLoan(ctx, data.loan);
  const startDate = toDay(data.startDate);
  const rule = await Recurring.create({
    ...data,
    startDate,
    endDate: data.endDate ? toDay(data.endDate) : undefined,
    nextRunDate: startDate,
    workspace: ctx.workspaceId,
    createdBy: ctx.userId,
  });
  await audit(ctx, "recurring.created", "Recurring", rule._id, { name: rule.name });
  return rule;
};

export const updateRecurring = async (ctx, id, data) => {
  const rule = await Recurring.findOne({ _id: id, workspace: ctx.workspaceId });
  if (!rule) throw apiError(404, "Recurring rule not found");
  Object.assign(rule, data);
  if (data.isActive) rule.lastError = "";
  await rule.save();
  return rule;
};

export const deleteRecurring = async (ctx, id) => {
  const rule = await Recurring.findOneAndDelete({ _id: id, workspace: ctx.workspaceId });
  if (!rule) throw apiError(404, "Recurring rule not found");
  await audit(ctx, "recurring.deleted", "Recurring", rule._id, { name: rule.name });
  return { id };
};

// Generates the record for one occurrence; the occurrence id makes it idempotent
const generateOccurrence = async (rule) => {
  const date = rule.nextRunDate;
  const occurrenceId = `${rule._id}:${dayKey(date)}`;
  const ctx = { workspaceId: rule.workspace, userId: rule.createdBy, idempotencyKey: `recurring:${occurrenceId}` };

  if (rule.kind === "emi") {
    if (await Idempotency.exists({ workspace: rule.workspace, key: ctx.idempotencyKey })) return;
    const installment = await Installment.findOne({ loan: rule.loan, isCurrent: true, status: { $in: OPEN_STATUSES }, dueDate: { $lte: date } }).sort({ dueDate: 1 });
    if (!installment) return;
    await payInstallment(ctx, installment._id, { account: rule.account, paymentMethod: rule.paymentMethod, date: dayKey(date) });
    return;
  }

  if (rule.kind === "bill") {
    await runFinancial(ctx, "recurring.bill", (session) =>
      insertBill(ctx, { name: rule.name, type: rule.billType, category: rule.category, amount: rule.amount, dueDate: date, recurring: rule._id, occurrenceId }, session));
    return;
  }

  await runFinancial(ctx, "recurring.transaction", (session) =>
    postEntry(ctx, {
      type: rule.kind,
      direction: rule.kind === "income" ? "in" : "out",
      amount: rule.amount,
      account: rule.account,
      category: rule.category,
      paymentMethod: rule.paymentMethod,
      date,
      description: rule.name,
      recurring: rule._id,
      occurrenceId,
    }, session));
  if (rule.kind === "expense") await checkBudgets(rule.workspace, date);
};

// Runs every due occurrence up to today
export const runDueRecurring = async (filter = {}) => {
  const rules = await Recurring.find({ ...filter, isActive: true, nextRunDate: { $lte: today() } });
  let generated = 0;
  for (const rule of rules) {
    let guard = 0;
    while (rule.isActive && rule.nextRunDate <= today() && guard < 400) {
      guard += 1;
      if (rule.endDate && rule.nextRunDate > rule.endDate) {
        rule.isActive = false;
        break;
      }
      try {
        await generateOccurrence(rule);
        generated += 1;
        rule.occurrences += 1;
        rule.nextRunDate = occurrenceDate(rule.startDate, rule.frequency, rule.occurrences, rule.customIntervalDays);
        rule.lastError = "";
      } catch (error) {
        rule.lastError = error.message;
        logger.warn(`Recurring ${rule._id} failed: ${error.message}`);
        await notify(rule.workspace, {
          type: "recurring", title: `${rule.name} could not run`, message: error.message, link: "/recurring",
          dedupeKey: `recurring:${rule._id}:${dayKey(rule.nextRunDate)}`,
        });
        break;
      }
    }
    if (rule.endDate && rule.nextRunDate > rule.endDate) rule.isActive = false;
    await rule.save();
  }
  return { generated };
};

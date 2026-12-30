import cron from "node-cron";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { Workspace } from "../models/Workspace.js";
import { Bill } from "../models/Bill.js";
import { Account } from "../models/Account.js";
import { Installment } from "../models/Loan.js";
import { Invoice } from "../models/Planning.js";
import { Party } from "../models/Lending.js";
import { remindParty } from "../services/lendingService.js";
import { addDays, dayKey, today } from "../utils/dates.js";
import { formatMoney } from "../utils/money.js";
import { runDueRecurring } from "../services/recurringService.js";
import { refreshOverdue, OPEN_STATUSES } from "../services/loanService.js";
import { notify } from "../services/notificationService.js";
import { billingCycle } from "../services/creditCardService.js";
import { processRenewals } from "../services/subscriptionService.js";
import { checkBalance } from "../services/balanceAlertService.js";

// Sends reminders for upcoming and overdue bills, EMIs, card dues and money lent or borrowed
export const sendReminders = async (filter = {}) => {
  const now = today();
  const workspaces = await Workspace.find({ ...filter, isActive: true });
  for (const workspace of workspaces) {
    const horizon = addDays(now, workspace.reminderDays);
    const [bills, emis, cards] = await Promise.all([
      Bill.find({ workspace: workspace._id, status: { $in: ["unpaid", "partial"] }, dueDate: { $lte: horizon } }),
      Installment.find({ workspace: workspace._id, isCurrent: true, status: { $in: OPEN_STATUSES }, dueDate: { $lte: horizon } }).populate("loan", "name type"),
      Account.find({ workspace: workspace._id, type: "credit_card", isArchived: false, balance: { $lt: 0 } }),
    ]);

    for (const bill of bills) {
      const overdue = bill.dueDate < now;
      await notify(workspace._id, {
        type: "bill", email: true, link: `/bills/${bill._id}`,
        title: overdue ? `${bill.name} is overdue` : `${bill.name} is due soon`,
        message: `${formatMoney(bill.amount - bill.paidAmount)} due on ${dayKey(bill.dueDate)}.`,
        dedupeKey: `bill:${bill._id}:${dayKey(bill.dueDate)}:${overdue ? "overdue" : "soon"}`,
      });
    }
    for (const emi of emis) {
      const overdue = emi.dueDate < now;
      await notify(workspace._id, {
        type: "emi", email: true, link: overdue ? "/emi?view=overdue" : "/emi",
        title: `${emi.loan?.name} EMI #${emi.number} ${overdue ? "is overdue" : "is due soon"}`,
        message: `${formatMoney(emi.remainingAmount)} due on ${dayKey(emi.dueDate)}.`,
        dedupeKey: `emi:${emi._id}:${overdue ? "overdue" : "soon"}`,
      });
    }
    const invoices = await Invoice.find({ workspace: workspace._id, status: { $in: ["unpaid", "partial"] }, dueDate: { $lte: horizon } }).populate("contact", "name");
    for (const invoice of invoices) {
      const overdue = invoice.dueDate < now;
      await notify(workspace._id, {
        type: "invoice", link: `/invoices/${invoice._id}`,
        title: `${invoice.number} ${overdue ? "is overdue" : "is due soon"}`,
        message: `${formatMoney(invoice.total - invoice.paidAmount)} from ${invoice.contact?.name} due on ${dayKey(invoice.dueDate)}.`,
        dedupeKey: `invoice:${invoice._id}:${dayKey(invoice.dueDate)}:${overdue ? "overdue" : "soon"}`,
      });
    }
    const parties = await Party.find({ workspace: workspace._id, balance: { $ne: 0 }, dueDate: { $lte: horizon } }).select("-entries");
    for (const party of parties) await remindParty(workspace, party);
    for (const card of cards) {
      const { dueDate } = billingCycle(card.card, now);
      if (dueDate < now || dueDate > horizon) continue;
      await notify(workspace._id, {
        type: "card", email: true, link: "/credit-cards",
        title: `${card.name} payment due`,
        message: `Outstanding ${formatMoney(-card.balance)} is due on ${dayKey(dueDate)}.`,
        dedupeKey: `card:${card._id}:${dayKey(dueDate)}`,
      });
    }
  }
};

// Catches balance drops made by the jobs themselves, such as recurring expenses
const checkBalances = async () => {
  const workspaces = await Workspace.find({ isActive: true, balanceAlertStep: { $ne: 0 } }).select("_id");
  for (const workspace of workspaces) await checkBalance(workspace._id);
};

// One pass of all scheduled maintenance
export const runJobs = async () => {
  const steps = [["overdue", () => refreshOverdue()], ["recurring", () => runDueRecurring()], ["reminders", () => sendReminders()], ["renewals", processRenewals], ["balances", checkBalances]];
  for (const [name, step] of steps) {
    try {
      await step();
    } catch (error) {
      logger.error(`Job ${name} failed: ${error.message}`);
    }
  }
};

export const startJobs = () => {
  if (!env.ENABLE_JOBS) return null;
  runJobs();
  return cron.schedule("0 * * * *", runJobs, { timezone: env.APP_TIMEZONE, noOverlap: true });
};

import dayjs from "dayjs";
import { Account } from "../models/Account.js";
import { Transaction } from "../models/Transaction.js";
import { apiError } from "../utils/api.js";
import { runFinancial } from "../utils/db.js";
import { addMonths, today } from "../utils/dates.js";
import { Decimal, roundPaise } from "../utils/money.js";
import { findAccount, postEntry } from "./ledgerService.js";
import { presentAccount } from "./accountService.js";
import { checkBudgets } from "./budgetService.js";

// Date for a given day of month, clamped to the month length
const dayInMonth = (monthStart, day) => {
  const start = dayjs.utc(monthStart).startOf("month");
  return start.date(Math.min(day, start.daysInMonth())).toDate();
};

// Current billing cycle dates for a card
export const billingCycle = (card, now = today()) => {
  let statementDate = dayInMonth(now, card.statementDay);
  if (statementDate > now) statementDate = dayInMonth(addMonths(now, -1), card.statementDay);
  const nextStatementDate = dayInMonth(addMonths(dayInMonth(statementDate, 1), 1), card.statementDay);
  let dueDate = dayInMonth(statementDate, card.dueDay);
  if (dueDate <= statementDate) dueDate = dayInMonth(addMonths(dayInMonth(statementDate, 1), 1), card.dueDay);
  return { statementDate, nextStatementDate, dueDate };
};

const presentCard = (account) => {
  const data = presentAccount(account);
  const minimumDue = roundPaise(new Decimal(data.outstanding).times(account.card.minimumDuePercent).div(100));
  const monthlyInterest = roundPaise(new Decimal(data.outstanding).times(account.card.interestRate).div(1200));
  return { ...data, ...billingCycle(account.card), minimumDue, estimatedInterest: monthlyInterest };
};

const findCard = async (ctx, id, session) => {
  const card = await findAccount(ctx.workspaceId, id, session);
  if (card.type !== "credit_card") throw apiError(400, "This account is not a credit card");
  return card;
};

export const listCards = async (ctx) => {
  const cards = await Account.find({ workspace: ctx.workspaceId, type: "credit_card", isArchived: false }).sort({ name: 1 });
  return cards.map(presentCard);
};

export const getCard = async (ctx, id) => {
  const card = await findCard(ctx, id);
  const transactions = await Transaction.find({ workspace: ctx.workspaceId, $or: [{ account: card._id }, { toAccount: card._id }] })
    .sort({ date: -1, createdAt: -1 })
    .limit(100)
    .populate("account toAccount", "name type");
  return { card: presentCard(card), transactions };
};

// Pays a card from a liquid account: settles the liability, never an expense
export const postCardPayment = async (ctx, cardId, data, session, extra = {}) => {
  const card = await findCard(ctx, cardId, session);
  const from = await findAccount(ctx.workspaceId, data.account, session);
  if (from.type === "credit_card") throw apiError(400, "Pay a credit card from a bank, cash or wallet account");
  const outstanding = Math.max(0, -card.balance);
  const amount = data.full ? outstanding : data.amount;
  if (!amount) throw apiError(400, "Nothing is outstanding on this card");
  if (amount > outstanding) throw apiError(400, "Payment is more than the outstanding amount");
  return postEntry(ctx, {
    type: "credit_card_payment",
    direction: "out",
    amount,
    account: from._id,
    toAccount: card._id,
    category: "Credit card payment",
    paymentMethod: data.paymentMethod,
    date: data.date,
    description: data.description || `Payment to ${card.name}`,
    referenceNumber: data.referenceNumber,
    ...extra,
  }, session);
};

export const payCard = (ctx, id, data) => runFinancial(ctx, `card.pay.${id}`, (session) => postCardPayment(ctx, id, data, session));

// Records interest or a late fee charged by the card issuer
export const chargeCard = async (ctx, id, data) => {
  const result = await runFinancial(ctx, `card.charge.${id}`, async (session) => {
    const card = await findCard(ctx, id, session);
    const figures = presentCard(card);
    const amount = data.amount || (data.kind === "interest" ? figures.estimatedInterest : card.card.lateFee);
    if (!amount) throw apiError(400, "Enter a charge amount");
    return postEntry(ctx, {
      type: data.kind === "interest" ? "interest_payment" : "expense",
      direction: "out",
      amount,
      account: card._id,
      category: data.kind === "interest" ? "Credit card interest" : "Late fees",
      paymentMethod: "credit_card",
      date: data.date,
      description: data.description || `${card.name} ${data.kind === "interest" ? "interest" : "late fee"}`,
      allowOverdraft: true,
    }, session);
  });
  await checkBudgets(ctx.workspaceId, data.date);
  return result;
};

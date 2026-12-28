import crypto from "node:crypto";
import { Installment, LoanPayment } from "../models/Loan.js";
import { apiError } from "../utils/api.js";
import { audit, createOne, runFinancial } from "../utils/db.js";
import { addDays, toDay, today } from "../utils/dates.js";
import { sumPaise } from "../utils/money.js";
import { paginate } from "../utils/query.js";
import { findAccount, postEntry } from "./ledgerService.js";
import { OPEN_STATUSES, assertActive, findLoan, openInstallments, refreshOverdue, regenerateSchedule, syncLoan } from "./loanService.js";
import { checkBudgets } from "./budgetService.js";

// Splits a payment into late fee, then interest, then principal
export const allocatePayment = (installment, amount) => {
  let left = amount;
  const take = (due) => {
    const part = Math.min(left, Math.max(0, due));
    left -= part;
    return part;
  };
  const lateFee = take(installment.lateFee - installment.paidLateFee);
  const interest = take(installment.interestComponent - installment.paidInterest);
  const principal = take(installment.principalComponent - installment.paidPrincipal);
  return { lateFee, interest, principal };
};

// Posts principal, interest and fee as separate linked ledger entries
const recordLoanPayment = async (ctx, loan, { kind, installment, principal, interest, lateFee, data }, session) => {
  const account = await findAccount(ctx.workspaceId, data.account, session);
  if (account.type === "credit_card") throw apiError(400, "Use a bank, cash or wallet account for loan payments");

  const borrowed = loan.type === "borrowed";
  const base = {
    direction: borrowed ? "out" : "in",
    account: account._id,
    paymentMethod: data.paymentMethod,
    date: data.date,
    referenceNumber: data.referenceNumber || loan.referenceNumber,
    source: loan.partyName,
    loan: loan._id,
    installment: installment?._id,
    groupId: crypto.randomUUID(),
  };
  const label = installment ? `${loan.name} EMI #${installment.number}` : `${loan.name} ${kind}`;
  const parts = [
    { amount: principal, type: "loan_repayment", category: "Loan principal", description: `${label} principal` },
    { amount: interest, type: borrowed ? "interest_payment" : "interest_received", category: borrowed ? "Loan interest" : "Interest received", description: `${label} interest` },
    { amount: lateFee, type: borrowed ? "expense" : "income", category: "Late fees", description: `${label} late fee` },
  ];

  const transactions = [];
  for (const part of parts) {
    if (part.amount > 0) transactions.push((await postEntry(ctx, { ...base, ...part }, session))._id);
  }

  const amount = principal + interest + lateFee;
  loan.remainingPrincipal -= principal;
  loan.principalPaid += principal;
  loan.interestPaid += interest;
  loan.feesPaid += lateFee;
  loan.totalPaid += amount;

  return createOne(LoanPayment, {
    workspace: ctx.workspaceId,
    loan: loan._id,
    installment: installment?._id,
    kind,
    amount,
    principal,
    interest,
    lateFee,
    account: account._id,
    paymentMethod: data.paymentMethod,
    date: toDay(data.date),
    referenceNumber: data.referenceNumber,
    transactions,
    createdBy: ctx.userId,
  }, session);
};

const afterPayment = async (ctx, result, date) => {
  if (result.loan.type === "borrowed") await checkBudgets(ctx.workspaceId, date);
  return result;
};

// Pays an installment in full or in part
export const payInstallment = async (ctx, installmentId, data, { partial = false } = {}) => {
  await refreshOverdue({ workspace: ctx.workspaceId, _id: installmentId });
  const result = await runFinancial(ctx, `emi.pay.${installmentId}`, async (session) => {
    const installment = await Installment.findOne({ _id: installmentId, workspace: ctx.workspaceId }).session(session);
    if (!installment) throw apiError(404, "Installment not found");
    if (!installment.isCurrent || !OPEN_STATUSES.includes(installment.status)) throw apiError(400, "This installment is not payable");
    const loan = await findLoan(ctx, installment.loan, session);
    assertActive(loan);

    const amount = data.amount ?? installment.remainingAmount;
    if (amount > installment.remainingAmount) throw apiError(400, "Payment is more than the amount due");
    if (!partial && amount !== installment.remainingAmount) throw apiError(400, "Use a partial payment for less than the amount due");
    if (partial && amount === installment.remainingAmount) throw apiError(400, "Use a full payment to settle this installment");

    const split = allocatePayment(installment, amount);
    const payment = await recordLoanPayment(ctx, loan, { kind: "emi", installment, ...split, data }, session);

    installment.paidAmount += amount;
    installment.paidLateFee += split.lateFee;
    installment.paidInterest += split.interest;
    installment.paidPrincipal += split.principal;
    installment.remainingAmount -= amount;
    if (installment.remainingAmount === 0) {
      installment.status = "paid";
      installment.paidAt = toDay(data.date);
    } else if (installment.status !== "overdue") {
      installment.status = "partial";
    }
    await installment.save({ session });
    await syncLoan(loan, session);
    return { payment, installment, loan };
  });
  return afterPayment(ctx, result, data.date);
};

// Extra principal payment, then a new schedule with shorter tenure or lower EMI
export const prepayLoan = (ctx, loanId, data) =>
  runFinancial(ctx, `loan.prepay.${loanId}`, async (session) => {
    const loan = await findLoan(ctx, loanId, session);
    assertActive(loan);
    if (data.amount >= loan.remainingPrincipal) throw apiError(400, "Use loan closure to repay the full principal");
    const open = await openInstallments(loan, session);
    if (open.some((i) => i.dueDate < today())) throw apiError(400, "Clear overdue EMIs before making a prepayment");

    const payment = await recordLoanPayment(ctx, loan, { kind: "prepayment", principal: data.amount, interest: 0, lateFee: 0, data }, session);
    await regenerateSchedule(ctx, loan, {
      reason: "Principal prepayment",
      installments: open.length,
      fixedEmi: data.mode === "reduce_tenure" ? loan.emiAmount : undefined,
    }, session);
    await syncLoan(loan, session);
    await audit(ctx, "loan.prepaid", "Loan", loan._id, { amount: data.amount, mode: data.mode }, session);
    return { payment, loan };
  });

// Amount needed to close a loan on a given date
export const closureQuote = async (loan, date = today(), session) => {
  const open = await openInstallments(loan, session);
  const due = open.filter((i) => i.dueDate <= toDay(date) || i.paidAmount > 0);
  const interest = sumPaise(due, (i) => i.interestComponent - i.paidInterest);
  const lateFee = sumPaise(open, (i) => i.lateFee - i.paidLateFee);
  return { principal: loan.remainingPrincipal, interest, lateFee, total: loan.remainingPrincipal + interest + lateFee };
};

export const getClosureQuote = async (ctx, loanId, date) => {
  await refreshOverdue({ workspace: ctx.workspaceId, loan: loanId });
  const loan = await findLoan(ctx, loanId);
  assertActive(loan);
  return closureQuote(loan, date || today());
};

// Settles the whole loan early
export const closeLoan = async (ctx, loanId, data) => {
  await refreshOverdue({ workspace: ctx.workspaceId, loan: loanId });
  const result = await runFinancial(ctx, `loan.close.${loanId}`, async (session) => {
    const loan = await findLoan(ctx, loanId, session);
    assertActive(loan);
    const quote = await closureQuote(loan, data.date, session);
    if (data.expectedTotal !== undefined && data.expectedTotal !== quote.total) throw apiError(409, "The closure amount changed. Review it again.");

    const payment = await recordLoanPayment(ctx, loan, { kind: "closure", ...quote, data }, session);
    await Installment.updateMany({ loan: loan._id, isCurrent: true, status: { $in: OPEN_STATUSES } }, { status: "settled", remainingAmount: 0 }, { session });
    loan.status = "closed";
    loan.closedAt = toDay(data.date);
    await syncLoan(loan, session);
    await audit(ctx, "loan.closed", "Loan", loan._id, quote, session);
    return { payment, loan };
  });
  return afterPayment(ctx, result, data.date);
};

// Adds a late fee to an installment
export const addLateFee = (ctx, installmentId, amount) =>
  runFinancial(ctx, `emi.fee.${installmentId}`, async (session) => {
    const installment = await Installment.findOne({ _id: installmentId, workspace: ctx.workspaceId, isCurrent: true }).session(session);
    if (!installment || !OPEN_STATUSES.includes(installment.status)) throw apiError(400, "This installment is not open");
    installment.lateFee += amount;
    installment.remainingAmount += amount;
    await installment.save({ session });
    await audit(ctx, "emi.late_fee", "Installment", installment._id, { amount }, session);
    return installment;
  });

const viewFilter = (view) => {
  const now = today();
  const open = { status: { $in: OPEN_STATUSES } };
  switch (view) {
    case "today": return { ...open, dueDate: now };
    case "overdue": return { ...open, dueDate: { $lt: now } };
    case "paid": return { status: "paid" };
    case "partial": return { status: { $in: ["partial", "overdue"] }, paidAmount: { $gt: 0 } };
    case "next7": return { ...open, dueDate: { $gte: now, $lte: addDays(now, 7) } };
    case "next30": return { ...open, dueDate: { $gte: now, $lte: addDays(now, 30) } };
    default: return { ...open, dueDate: { $gte: now } };
  }
};

export const listEmis = async (ctx, query) => {
  await refreshOverdue({ workspace: ctx.workspaceId });
  const base = { workspace: ctx.workspaceId, isCurrent: true, ...(query.loan && { loan: query.loan }) };
  const result = await paginate(
    Installment,
    { ...base, ...viewFilter(query.view) },
    { ...query, sort: { dueDate: query.view === "paid" ? -1 : 1, number: 1 } },
    [{ path: "loan", select: "name type partyName account" }]
  );
  const views = ["upcoming", "today", "overdue", "paid", "partial", "next7", "next30"];
  const counts = Object.fromEntries(await Promise.all(views.map(async (view) => [view, await Installment.countDocuments({ ...base, ...viewFilter(view) })])));
  return { ...result, counts };
};

export const getEmi = async (ctx, id) => {
  await refreshOverdue({ workspace: ctx.workspaceId, _id: id });
  const installment = await Installment.findOne({ _id: id, workspace: ctx.workspaceId }).populate("loan", "name type partyName account remainingPrincipal");
  if (!installment) throw apiError(404, "Installment not found");
  const payments = await LoanPayment.find({ workspace: ctx.workspaceId, installment: installment._id }).populate("account", "name").sort({ date: 1 });
  return { installment, payments };
};

export const listEmiHistory = (ctx, query) =>
  paginate(
    LoanPayment,
    { workspace: ctx.workspaceId, ...(query.loan && { loan: query.loan }) },
    { ...query, sort: { date: -1, createdAt: -1 } },
    [{ path: "loan", select: "name type" }, { path: "account", select: "name" }, { path: "installment", select: "number" }]
  );

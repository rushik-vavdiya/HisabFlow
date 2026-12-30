import { Loan, Installment, LoanPayment } from "../models/Loan.js";
import { apiError } from "../utils/api.js";
import { audit, createOne, runFinancial } from "../utils/db.js";
import { occurrenceDate, toDay, today } from "../utils/dates.js";
import { sumPaise } from "../utils/money.js";
import { searchRegex } from "../utils/query.js";
import { buildSchedule, monthlyEquivalent } from "./emiCalculator.js";
import { findAccount, findAttachment, postEntry, methodForAccount } from "./ledgerService.js";
import { enforceLimit } from "./subscriptionService.js";

export const OPEN_STATUSES = ["pending", "partial", "overdue"];

export const findLoan = async (ctx, id, session) => {
  const loan = await Loan.findOne({ _id: id, workspace: ctx.workspaceId }).session(session || null);
  if (!loan) throw apiError(404, "Loan not found");
  return loan;
};

export const assertActive = (loan) => {
  if (loan.status !== "active") throw apiError(400, "This loan is no longer active");
};

// Marks past-due installments overdue and adds the configured late fee once
export const refreshOverdue = async (filter = {}, session) => {
  const due = await Installment.find({ ...filter, isCurrent: true, status: { $in: ["pending", "partial"] }, dueDate: { $lt: today() } }).session(session || null);
  if (!due.length) return;
  const loans = await Loan.find({ _id: { $in: [...new Set(due.map((installment) => installment.loan))] } }).session(session || null);
  const byId = new Map(loans.map((loan) => [String(loan._id), loan]));
  await Promise.all(due.map((installment) => {
    const loan = byId.get(String(installment.loan));
    if (loan?.status !== "active") return null;
    const fee = installment.lateFee === 0 ? loan.lateFee : 0;
    return Installment.updateOne(
      { _id: installment._id, status: installment.status, lateFee: installment.lateFee },
      { $set: { status: "overdue" }, $inc: { lateFee: fee, remainingAmount: fee } },
      { session }
    );
  }));
};

const termsOf = (loan) => ({
  principal: loan.remainingPrincipal,
  interestRate: loan.interestRate,
  interestMethod: loan.interestMethod,
  frequency: loan.frequency,
  customIntervalDays: loan.customIntervalDays,
});

// Saves a schedule version and its installments
const saveSchedule = async (ctx, loan, schedule, reason, session) => {
  await Installment.insertMany(
    schedule.installments.map((item) => ({ ...item, workspace: ctx.workspaceId, loan: loan._id, scheduleVersion: loan.scheduleVersion })),
    { session }
  );
  loan.emiAmount = schedule.emiAmount;
  loan.endDate = schedule.endDate;
  loan.scheduleVersions.push({
    version: loan.scheduleVersion,
    reason,
    principal: schedule.installments[0].openingPrincipal,
    interestRate: loan.interestRate,
    interestMethod: loan.interestMethod,
    installments: schedule.installments.length,
    emiAmount: schedule.emiAmount,
    totalInterest: schedule.totalInterest,
    createdBy: ctx.userId,
  });
};

export const openInstallments = (loan, session) =>
  Installment.find({ loan: loan._id, isCurrent: true, status: { $in: OPEN_STATUSES } }).sort({ dueDate: 1, number: 1 }).session(session || null);

// Recomputes next payment date, interest estimate and completion
export const syncLoan = async (loan, session) => {
  const open = await openInstallments(loan, session);
  loan.nextPaymentDate = open[0]?.dueDate || null;
  const unpaidInterest = sumPaise(open, (i) => i.interestComponent - i.paidInterest);
  loan.totalInterest = loan.interestPaid + unpaidInterest;
  if (loan.status === "active" && loan.remainingPrincipal === 0 && open.length === 0) {
    loan.status = "completed";
    loan.closedAt = today();
  }
  await loan.save({ session });
};

// Replaces the unpaid part of a schedule with a new version, keeping history
export const regenerateSchedule = async (ctx, loan, { reason, installments, fixedEmi, firstEmiDate, customSchedule }, session) => {
  const open = await openInstallments(loan, session);
  const last = await Installment.findOne({ loan: loan._id, isCurrent: true, status: { $nin: OPEN_STATUSES } }).sort({ number: -1 }).session(session);
  const startNumber = (last?.number || 0) + 1;
  // Carry forward charges already owed on overdue or partly paid installments
  const owed = open.filter((i) => i.paidAmount > 0 || i.dueDate < today());
  const upcoming = open.find((i) => !owed.includes(i));
  const fallbackDate = upcoming?.dueDate || occurrenceDate(open[open.length - 1]?.dueDate || today(), loan.frequency, 1, loan.customIntervalDays);
  let nextDate = firstEmiDate ? toDay(firstEmiDate) : fallbackDate;
  if (!firstEmiDate && nextDate < today()) nextDate = occurrenceDate(today(), loan.frequency, 1, loan.customIntervalDays);
  const carriedInterest = sumPaise(owed, (i) => i.interestComponent - i.paidInterest);
  const carriedFee = sumPaise(open, (i) => i.lateFee - i.paidLateFee);

  await Installment.updateMany({ _id: { $in: open.map((i) => i._id) } }, { isCurrent: false, status: "superseded" }, { session });
  loan.scheduleVersion += 1;

  const count = installments || Math.max(1, open.length);
  const schedule = buildSchedule({
    ...termsOf(loan),
    installments: count,
    firstEmiDate: nextDate,
    startNumber,
    fixedEmi: loan.interestMethod === "flat" ? undefined : fixedEmi,
    customSchedule,
    startDate: today(),
  });

  const first = schedule.installments[0];
  if (carriedInterest > 0) {
    first.interestComponent += carriedInterest;
    first.emiAmount += carriedInterest;
    first.remainingAmount += carriedInterest;
    schedule.totalInterest += carriedInterest;
  }
  if (carriedFee > 0) {
    first.lateFee = carriedFee;
    first.remainingAmount += carriedFee;
  }
  await saveSchedule(ctx, loan, schedule, reason, session);
  return schedule;
};

export const previewSchedule = (data) => buildSchedule(normalizeTerms(data));

const normalizeTerms = (data) => {
  const interestMethod = data.interestRate === 0 ? "interest_free" : data.interestMethod;
  const startDate = toDay(data.startDate);
  const customSchedule = data.customSchedule?.length ? data.customSchedule : undefined;
  const firstEmiDate = customSchedule
    ? toDay(customSchedule[0].dueDate)
    : data.firstEmiDate ? toDay(data.firstEmiDate) : occurrenceDate(startDate, data.frequency, 1, data.customIntervalDays);
  if (firstEmiDate <= startDate) throw apiError(400, "First EMI date must be after the start date");
  return {
    ...data,
    interestMethod,
    interestRate: interestMethod === "interest_free" ? 0 : data.interestRate,
    startDate,
    firstEmiDate,
    customSchedule,
    installments: customSchedule ? customSchedule.length : data.installments,
  };
};

// Creates a loan, its schedule and the disbursement entry
export const createLoan = (ctx, data) =>
  runFinancial(ctx, "loan.create", async (session) => {
    await enforceLimit(ctx.workspaceId, "loans", session);
    const terms = normalizeTerms(data);
    const account = await findAccount(ctx.workspaceId, data.account, session);
    if (account.type === "credit_card") throw apiError(400, "Link a bank, cash or wallet account");

    const schedule = buildSchedule(terms);
    const { customSchedule, recordDisbursement, documentIds = [], ...fields } = terms;
    const documents = [];
    for (const id of documentIds) documents.push(await findAttachment(ctx.workspaceId, id, session));

    const loan = await createOne(Loan, {
      ...fields,
      documents,
      workspace: ctx.workspaceId,
      remainingPrincipal: terms.principal,
      createdBy: ctx.userId,
    }, session);
    await saveSchedule(ctx, loan, schedule, "Loan created", session);
    await syncLoan(loan, session);

    if (recordDisbursement) {
      await postEntry(ctx, {
        type: "loan_disbursement",
        direction: loan.type === "borrowed" ? "in" : "out",
        amount: loan.principal,
        account: account._id,
        category: loan.type === "borrowed" ? "Loan received" : "Loan given",
        source: loan.partyName,
        paymentMethod: methodForAccount(account),
        date: loan.startDate,
        description: `${loan.name} disbursement`,
        referenceNumber: loan.referenceNumber,
        loan: loan._id,
      }, session);
    }
    await audit(ctx, "loan.created", "Loan", loan._id, { principal: loan.principal }, session);
    return loan;
  });

// Adds progress figures to a loan
export const presentLoan = (loan, open = []) => {
  const data = loan.toJSON();
  const now = today();
  const overdue = open.filter((i) => i.dueDate < now);
  data.remainingInterest = sumPaise(open, (i) => i.interestComponent - i.paidInterest);
  data.overdueCount = overdue.length;
  data.overdueAmount = sumPaise(overdue, (i) => i.remainingAmount);
  data.remainingInstallments = open.length;
  data.progress = Math.round((loan.principalPaid / loan.principal) * 100);
  data.monthlyEmi = loan.status === "active" ? monthlyEquivalent(loan.emiAmount, loan.frequency, loan.customIntervalDays) : 0;
  return data;
};

const groupOpen = async (workspaceId) => {
  const open = await Installment.find({ workspace: workspaceId, isCurrent: true, status: { $in: OPEN_STATUSES } })
    .select("loan dueDate interestComponent paidInterest remainingAmount").lean();
  const byLoan = new Map();
  for (const item of open) {
    const key = String(item.loan);
    if (!byLoan.has(key)) byLoan.set(key, []);
    byLoan.get(key).push(item);
  }
  return byLoan;
};

export const listLoans = async (ctx, query = {}) => {
  const filter = { workspace: ctx.workspaceId };
  if (query.type) filter.type = query.type;
  if (query.status === "active") filter.status = "active";
  if (query.status === "completed") filter.status = { $in: ["completed", "closed"] };
  if (query.search) filter.$or = [{ name: searchRegex(query.search) }, { partyName: searchRegex(query.search) }, { referenceNumber: searchRegex(query.search) }];

  const [loans, byLoan] = await Promise.all([
    Loan.find(filter).populate("account", "name type").sort({ createdAt: -1 }),
    refreshOverdue({ workspace: ctx.workspaceId }).then(() => groupOpen(ctx.workspaceId)),
  ]);
  const items = loans.map((loan) => presentLoan(loan, byLoan.get(String(loan._id))));
  return query.status === "overdue" ? items.filter((loan) => loan.overdueCount > 0) : items;
};

// Combined figures across all loans, split by borrowed and lent
export const getLoanOverview = async (ctx) => {
  const [loans, nextEmi] = await Promise.all([
    listLoans(ctx),
    Installment.findOne({ workspace: ctx.workspaceId, isCurrent: true, status: { $in: ["pending", "partial"] }, dueDate: { $gte: today() } })
      .sort({ dueDate: 1 })
      .populate("loan", "name type"),
  ]);
  const summarize = (type) => {
    const group = loans.filter((loan) => loan.type === type);
    const active = group.filter((loan) => loan.status === "active");
    return {
      originalAmount: sumPaise(group, (l) => l.principal),
      outstandingPrincipal: sumPaise(active, (l) => l.remainingPrincipal),
      monthlyEmi: sumPaise(active, (l) => l.monthlyEmi),
      interestPaid: sumPaise(group, (l) => l.interestPaid),
      remainingInterest: sumPaise(active, (l) => l.remainingInterest),
      overdueCount: sumPaise(active, (l) => l.overdueCount),
      overdueAmount: sumPaise(active, (l) => l.overdueAmount),
      activeCount: active.length,
      completedCount: group.length - active.length,
    };
  };
  return { borrowed: summarize("borrowed"), lent: summarize("lent"), nextEmi };
};

export const getLoan = async (ctx, id) => {
  await refreshOverdue({ workspace: ctx.workspaceId, loan: id });
  const loan = await findLoan(ctx, id);
  await loan.populate("account", "name type");
  return presentLoan(loan, await openInstallments(loan));
};

// Current schedule, or a preserved older version
export const getSchedule = async (ctx, id, version) => {
  await refreshOverdue({ workspace: ctx.workspaceId, loan: id });
  const loan = await findLoan(ctx, id);
  const filter = version ? { loan: loan._id, scheduleVersion: version } : { loan: loan._id, isCurrent: true };
  const installments = await Installment.find(filter).sort({ number: 1 });
  return { loan, versions: loan.scheduleVersions, installments };
};

export const updateLoan = async (ctx, id, data) => {
  const loan = await findLoan(ctx, id);
  const { documentIds, ...fields } = data;
  if (fields.account) {
    const account = await findAccount(ctx.workspaceId, fields.account);
    if (account.type === "credit_card") throw apiError(400, "Link a bank, cash or wallet account");
  }
  Object.assign(loan, fields);
  for (const docId of documentIds || []) loan.documents.push(await findAttachment(ctx.workspaceId, docId));
  await loan.save();
  await audit(ctx, "loan.updated", "Loan", loan._id, data);
  return loan;
};

// Changes rate, tenure or frequency and builds a new schedule version
export const recalculateLoan = (ctx, id, data) =>
  runFinancial(ctx, `loan.recalculate.${id}`, async (session) => {
    const loan = await findLoan(ctx, id, session);
    assertActive(loan);
    if (loan.remainingPrincipal === 0) throw apiError(400, "No principal remains to reschedule");
    if (data.interestRate !== undefined) loan.interestRate = data.interestRate;
    if (data.interestMethod) loan.interestMethod = data.interestMethod;
    if (loan.interestRate === 0) loan.interestMethod = "interest_free";
    else if (loan.interestMethod === "interest_free") loan.interestMethod = data.interestMethod === "flat" ? "flat" : "reducing";
    if (data.frequency) loan.frequency = data.frequency;
    if (data.customIntervalDays) loan.customIntervalDays = data.customIntervalDays;
    if (data.firstEmiDate && toDay(data.firstEmiDate) < today()) throw apiError(400, "Next EMI date cannot be in the past");

    await regenerateSchedule(ctx, loan, {
      reason: data.reason || "Terms changed",
      installments: data.installments,
      firstEmiDate: data.firstEmiDate,
      customSchedule: data.customSchedule,
    }, session);
    await syncLoan(loan, session);
    await audit(ctx, "loan.recalculated", "Loan", loan._id, data, session);
    return loan;
  });

// Skips the next installment and extends the schedule
export const takeHoliday = (ctx, id) =>
  runFinancial(ctx, `loan.holiday.${id}`, async (session) => {
    const loan = await findLoan(ctx, id, session);
    assertActive(loan);
    if (!loan.allowHoliday || loan.holidaysUsed >= loan.maxHolidays) throw apiError(400, "No payment holidays are available for this loan");
    const open = await openInstallments(loan, session);
    const next = open[0];
    if (!next || next.paidAmount > 0 || next.dueDate < today()) throw apiError(400, "Only an upcoming unpaid installment can be skipped");

    next.status = "holiday";
    next.remainingAmount = 0;
    await next.save({ session });
    loan.holidaysUsed += 1;
    await regenerateSchedule(ctx, loan, {
      reason: "Payment holiday",
      installments: open.length,
      firstEmiDate: occurrenceDate(next.dueDate, loan.frequency, 1, loan.customIntervalDays),
    }, session);
    await syncLoan(loan, session);
    await audit(ctx, "loan.holiday", "Loan", loan._id, { installment: next.number }, session);
    return loan;
  });

export const getLoanHistory = async (ctx, id) => {
  const loan = await findLoan(ctx, id);
  const payments = await LoanPayment.find({ workspace: ctx.workspaceId, loan: loan._id })
    .sort({ date: -1, createdAt: -1 })
    .populate("account", "name")
    .populate("installment", "number dueDate")
    .populate("createdBy", "name");
  return { payments, versions: loan.scheduleVersions };
};

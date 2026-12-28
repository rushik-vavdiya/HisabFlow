import { Decimal, roundPaise, sumPaise } from "../utils/money.js";
import { diffDays, occurrenceDate, toDay } from "../utils/dates.js";
import { apiError } from "../utils/api.js";

export const MAX_INSTALLMENTS = 600;

// Number of installments in a year
export const periodsPerYear = (frequency, customIntervalDays = 30) =>
  ({ weekly: 52, monthly: 12, quarterly: 4 })[frequency] || new Decimal(365).div(customIntervalDays).toNumber();

const periodRate = (annualRate, frequency, customIntervalDays) =>
  new Decimal(annualRate).div(100).div(periodsPerYear(frequency, customIntervalDays));

// EMI for one period in whole paise
export const calculateEmi = ({ principal, interestRate, interestMethod, installments, frequency, customIntervalDays }) => {
  const P = new Decimal(principal);
  if (interestMethod === "interest_free" || interestRate === 0) return roundPaise(P.div(installments));

  const r = periodRate(interestRate, frequency, customIntervalDays);
  if (interestMethod === "flat") {
    const totalInterest = roundPaise(P.times(r).times(installments));
    return roundPaise(P.plus(totalInterest).div(installments));
  }
  const growth = r.plus(1).pow(installments);
  return roundPaise(P.times(r).times(growth).div(growth.minus(1)));
};

const row = (number, dueDate, opening, principalPart, interestPart) => ({
  number,
  dueDate,
  openingPrincipal: opening,
  emiAmount: principalPart + interestPart,
  principalComponent: principalPart,
  interestComponent: interestPart,
  closingPrincipal: opening - principalPart,
  paidAmount: 0,
  remainingAmount: principalPart + interestPart,
  status: "pending",
});

// Builds an amortization schedule; the last installment absorbs rounding
export const buildSchedule = (terms) => {
  const { principal, interestRate = 0, interestMethod, installments, frequency, customIntervalDays = 30, firstEmiDate, startNumber = 1, fixedEmi } = terms;
  if (terms.customSchedule?.length) return buildCustomSchedule(terms);
  if (installments < 1 || installments > MAX_INSTALLMENTS) throw apiError(400, `Installments must be between 1 and ${MAX_INSTALLMENTS}`);

  const method = interestRate === 0 ? "interest_free" : interestMethod;
  const emi = fixedEmi || calculateEmi({ ...terms, interestMethod: method });
  const r = periodRate(interestRate, frequency, customIntervalDays);
  const anchor = toDay(firstEmiDate);
  const rows = [];
  let opening = principal;

  if (method === "flat") {
    const totalInterest = roundPaise(new Decimal(principal).times(r).times(installments));
    const interestEach = Math.floor(totalInterest / installments);
    const principalEach = Math.floor(principal / installments);
    for (let i = 0; i < installments; i += 1) {
      const last = i === installments - 1;
      const principalPart = last ? opening : principalEach;
      const interestPart = last ? totalInterest - interestEach * (installments - 1) : interestEach;
      rows.push(row(startNumber + i, occurrenceDate(anchor, frequency, i, customIntervalDays), opening, principalPart, interestPart));
      opening -= principalPart;
    }
  } else {
    const limit = fixedEmi ? MAX_INSTALLMENTS : installments;
    for (let i = 0; i < limit && opening > 0; i += 1) {
      const interestPart = method === "interest_free" ? 0 : roundPaise(new Decimal(opening).times(r));
      if (emi <= interestPart) throw apiError(400, "EMI is too small to cover the interest");
      if (fixedEmi && i === limit - 1 && emi - interestPart < opening) throw apiError(400, "EMI is too small to repay this loan");
      let principalPart = emi - interestPart;
      const last = i === limit - 1 || principalPart >= opening;
      if (last) principalPart = opening;
      rows.push(row(startNumber + i, occurrenceDate(anchor, frequency, i, customIntervalDays), opening, principalPart, interestPart));
      opening -= principalPart;
    }
  }

  return summarize(rows, method === "flat" ? rows[0].emiAmount : emi);
};

// Schedule from user-defined dates and amounts
const buildCustomSchedule = ({ principal, interestRate = 0, interestMethod, startDate, customSchedule, startNumber = 1 }) => {
  const entries = customSchedule.map((item) => ({ dueDate: toDay(item.dueDate), amount: item.amount }));
  let previous = toDay(startDate);
  let opening = principal;
  const rows = [];

  entries.forEach((entry, i) => {
    const days = diffDays(entry.dueDate, previous);
    if (days <= 0) throw apiError(400, "Custom schedule dates must be after the start date and in order");
    const base = interestMethod === "flat" ? principal : opening;
    const interestPart = interestMethod === "interest_free" || interestRate === 0
      ? 0
      : roundPaise(new Decimal(base).times(interestRate).div(100).times(days).div(365));
    const last = i === entries.length - 1;
    const principalPart = last ? opening : entry.amount - interestPart;
    if (principalPart <= 0) throw apiError(400, `Custom installment ${i + 1} does not cover its interest`);
    if (!last && principalPart >= opening) throw apiError(400, `Custom installment ${i + 1} repays the loan too early`);
    rows.push(row(startNumber + i, entry.dueDate, opening, principalPart, interestPart));
    opening -= principalPart;
    previous = entry.dueDate;
  });

  return summarize(rows, rows[0].emiAmount);
};

const summarize = (rows, emiAmount) => ({
  emiAmount,
  totalInterest: sumPaise(rows, (r) => r.interestComponent),
  totalPayable: sumPaise(rows, (r) => r.emiAmount),
  endDate: rows[rows.length - 1].dueDate,
  installments: rows,
});

// Monthly equivalent of an installment amount
export const monthlyEquivalent = (amount, frequency, customIntervalDays) =>
  roundPaise(new Decimal(amount).times(periodsPerYear(frequency, customIntervalDays)).div(12));

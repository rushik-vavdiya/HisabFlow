import { z } from "zod";
import { INTEREST_METHODS, LOAN_FREQUENCIES } from "../config/constants.js";
import { amount, dateField, listQuery, nonNegativeAmount, objectId, optionalDate, optionalId, paymentMethod, requiredText, text } from "./common.js";
import { MAX_INSTALLMENTS } from "../services/emiCalculator.js";

const rate = z.coerce.number().min(0).max(100);
const count = z.coerce.number().int().min(1).max(MAX_INSTALLMENTS);
const customSchedule = z.array(z.object({ dueDate: dateField, amount })).min(1).max(MAX_INSTALLMENTS);

const terms = {
  principal: amount,
  interestRate: rate.default(0),
  interestMethod: z.enum(INTEREST_METHODS).default("reducing"),
  startDate: dateField,
  firstEmiDate: optionalDate,
  installments: count.default(12),
  frequency: z.enum(LOAN_FREQUENCIES).default("monthly"),
  customIntervalDays: z.coerce.number().int().min(1).max(3650).default(30),
  customSchedule: customSchedule.optional(),
};

export const schedulePreviewSchema = z.object(terms);

const details = {
  name: requiredText("Loan name"),
  partyName: requiredText("Lender or borrower name"),
  partyType: z.enum(["bank", "institution", "friend", "family", "business", "other"]),
  partyContact: text(120),
  referenceNumber: text(60),
  account: objectId,
  lateFee: nonNegativeAmount,
  allowHoliday: z.boolean(),
  maxHolidays: z.coerce.number().int().min(0).max(24),
  notes: text(1000),
  documentIds: z.array(objectId).max(10),
};

export const createLoanSchema = z.object({
  ...terms,
  type: z.enum(["borrowed", "lent"]),
  name: details.name,
  partyName: details.partyName,
  partyType: details.partyType.default("bank"),
  partyContact: details.partyContact.default(""),
  referenceNumber: details.referenceNumber.default(""),
  account: details.account,
  lateFee: details.lateFee.default(0),
  allowHoliday: details.allowHoliday.default(false),
  maxHolidays: details.maxHolidays.default(0),
  notes: details.notes.default(""),
  documentIds: details.documentIds.default([]),
  recordDisbursement: z.boolean().default(true),
});

export const updateLoanSchema = z.object(details).partial();

export const recalculateSchema = z.object({
  interestRate: rate.optional(),
  interestMethod: z.enum(INTEREST_METHODS).optional(),
  installments: count.optional(),
  frequency: z.enum(LOAN_FREQUENCIES).optional(),
  customIntervalDays: z.coerce.number().int().min(1).max(3650).optional(),
  firstEmiDate: optionalDate,
  customSchedule: customSchedule.optional(),
  reason: text(200).optional(),
});

const paymentBase = { account: objectId, paymentMethod, date: dateField, referenceNumber: text(60).default("") };

export const emiPaymentSchema = z.object({ ...paymentBase, amount: amount.optional() });
export const partialPaymentSchema = z.object({ ...paymentBase, amount });
export const prepaymentSchema = z.object({ ...paymentBase, amount, mode: z.enum(["reduce_tenure", "reduce_emi"]).default("reduce_tenure") });
export const closureSchema = z.object({ ...paymentBase, expectedTotal: amount.optional() });
export const lateFeeSchema = z.object({ amount });

export const loanQuery = z.object({
  type: z.enum(["borrowed", "lent"]).optional(),
  status: z.enum(["active", "completed", "overdue"]).optional(),
  search: z.string().max(80).optional(),
});
export const scheduleQuery = z.object({ version: z.coerce.number().int().min(1).optional() });
export const closureQuery = z.object({ date: optionalDate });
export const emiQuery = z.object({
  ...listQuery,
  view: z.enum(["upcoming", "today", "overdue", "paid", "partial", "next7", "next30"]).default("upcoming"),
  loan: optionalId,
});

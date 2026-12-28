import { z } from "zod";
import { ACCOUNT_TYPES, PAYMENT_METHODS } from "../config/constants.js";
import { amount, dateField, nonNegativeAmount, objectId, optionalDate, requiredText, text } from "./common.js";

export const cardSchema = z.object({
  creditLimit: amount,
  statementDay: z.coerce.number().int().min(1).max(31).default(1),
  dueDay: z.coerce.number().int().min(1).max(31).default(20),
  minimumDuePercent: z.coerce.number().min(0).max(100).default(5),
  interestRate: z.coerce.number().min(0).max(100).default(36),
  lateFee: nonNegativeAmount.default(0),
});

const cardUpdateSchema = z.object({
  creditLimit: amount.optional(),
  statementDay: z.coerce.number().int().min(1).max(31).optional(),
  dueDay: z.coerce.number().int().min(1).max(31).optional(),
  minimumDuePercent: z.coerce.number().min(0).max(100).optional(),
  interestRate: z.coerce.number().min(0).max(100).optional(),
  lateFee: nonNegativeAmount.optional(),
});

export const createAccountSchema = z
  .object({
    name: requiredText("Account name", 80),
    type: z.enum(ACCOUNT_TYPES),
    institution: text(80).default(""),
    accountNumber: text(30).default(""),
    openingBalance: nonNegativeAmount.default(0),
    openingDate: optionalDate,
    card: cardSchema.optional(),
  })
  .refine((data) => data.type !== "credit_card" || data.card, { path: ["card"], message: "Credit card details are required" });

export const updateAccountSchema = z.object({
  name: requiredText("Account name", 80).optional(),
  institution: text(80).optional(),
  accountNumber: text(30).optional(),
  isArchived: z.boolean().optional(),
  card: cardUpdateSchema.optional(),
});

const movement = {
  amount,
  date: dateField,
  description: text(300).optional(),
  referenceNumber: text(60).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
};

export const fundsSchema = z.object({ ...movement, category: text(60).optional(), treatAsIncomeOrExpense: z.boolean().default(false) });
export const transferSchema = z.object({ ...movement, fromAccount: objectId, toAccount: objectId });
export const reconcileSchema = z.object({ statementBalance: nonNegativeAmount, date: dateField, note: text(300).optional() });
export const statementQuery = z.object({ from: optionalDate, to: optionalDate });

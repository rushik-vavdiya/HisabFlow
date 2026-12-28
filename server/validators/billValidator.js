import { z } from "zod";
import { BILL_TYPES } from "../config/constants.js";
import { amount, attachmentId, dateField, listQuery, objectId, optionalId, paymentMethod, requiredText, text } from "./common.js";

export const createBillSchema = z
  .object({
    name: requiredText("Bill name"),
    type: z.enum(BILL_TYPES).default("custom"),
    vendor: text(120).default(""),
    category: text(60).optional(),
    amount,
    dueDate: dateField,
    creditCard: optionalId,
    notes: text(500).default(""),
    attachmentId,
  })
  .refine((data) => data.type !== "credit_card" || data.creditCard, { path: ["creditCard"], message: "Select a credit card" });

export const updateBillSchema = z.object({
  name: requiredText("Bill name").optional(),
  vendor: text(120).optional(),
  category: text(60).optional(),
  amount: amount.optional(),
  dueDate: dateField.optional(),
  notes: text(500).optional(),
  attachmentId,
});

export const paymentSchema = z.object({
  amount,
  account: objectId,
  paymentMethod,
  date: dateField,
  referenceNumber: text(60).default(""),
});

export const billQuery = z.object({
  ...listQuery,
  status: z.enum(["unpaid", "partial", "paid", "overdue", "cancelled"]).optional(),
  type: z.enum(BILL_TYPES).optional(),
});

export const cardPaymentSchema = z
  .object({
    amount: amount.optional(),
    full: z.boolean().default(false),
    account: objectId,
    paymentMethod,
    date: dateField,
    referenceNumber: text(60).default(""),
  })
  .refine((data) => data.full || data.amount, { path: ["amount"], message: "Enter a payment amount" });

export const cardChargeSchema = z.object({
  kind: z.enum(["interest", "late_fee"]),
  amount: amount.optional(),
  date: dateField,
  description: text(300).optional(),
});

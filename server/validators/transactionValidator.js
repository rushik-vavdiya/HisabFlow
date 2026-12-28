import { z } from "zod";
import { PAYMENT_METHODS, TRANSACTION_TYPES } from "../config/constants.js";
import { amount, attachmentId, dateField, listQuery, objectId, optionalDate, optionalId, paymentMethod, requiredText, text } from "./common.js";

export const tagsField = z.array(requiredText("Tag", 30).toLowerCase()).max(10).transform((tags) => [...new Set(tags)]);

const entryFields = {
  tags: tagsField.default([]),
  amount,
  account: objectId,
  category: requiredText("Category", 60),
  subcategory: text(60).default(""),
  source: text(120).default(""),
  paymentMethod,
  date: dateField,
  description: text(500).default(""),
  referenceNumber: text(60).default(""),
  attachmentId,
};

export const createTransactionSchema = z.object({ type: z.enum(["income", "expense"]), ...entryFields });
export const correctTransactionSchema = z.object(entryFields);
export const reverseTransactionSchema = z.object({ reason: text(200).default("") });

export const transactionQuery = z.object({
  ...listQuery,
  type: z.enum(Object.keys(TRANSACTION_TYPES)).optional(),
  classification: z.enum([...new Set(Object.values(TRANSACTION_TYPES))]).optional(),
  direction: z.enum(["in", "out"]).optional(),
  account: optionalId,
  category: z.string().max(60).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  from: optionalDate,
  to: optionalDate,
  hideReversed: z.stringbool().optional(),
  tag: z.string().trim().toLowerCase().max(30).optional(),
  minAmount: z.coerce.number().int().min(0).optional(),
  maxAmount: z.coerce.number().int().min(0).optional(),
});

export const importSchema = z.object({
  account: objectId,
  rows: z.array(z.object({
    date: dateField,
    type: z.enum(["income", "expense"]),
    amount,
    description: text(500).default(""),
    category: text(60).default(""),
    source: text(120).default(""),
    referenceNumber: text(60).default(""),
  })).min(1, "Add at least one row").max(300, "Import up to 300 rows at a time"),
});

export const categorySchema = z.object({
  name: requiredText("Category name", 60),
  kind: z.enum(["income", "expense"]),
  subcategories: z.array(requiredText("Subcategory", 60)).max(30).default([]),
});
export const updateCategorySchema = z.object({
  name: requiredText("Category name", 60).optional(),
  subcategories: z.array(requiredText("Subcategory", 60)).max(30).optional(),
});

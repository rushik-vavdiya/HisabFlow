import { z } from "zod";
import { amount, dateField, listQuery, nonNegativeAmount, objectId, optionalId, paymentMethod, requiredText, text } from "./common.js";
import { monthField } from "./financeValidator.js";
import { tagsField } from "./transactionValidator.js";

const goalFields = {
  name: requiredText("Goal name", 80),
  category: z.enum(["emergency", "travel", "home", "vehicle", "education", "retirement", "business", "other"]),
  targetAmount: amount,
  targetDate: dateField,
  account: optionalId,
  notes: text(500),
};
export const goalSchema = z.object({
  ...goalFields,
  category: goalFields.category.default("other"),
  notes: goalFields.notes.default(""),
});
export const updateGoalSchema = z.object({ ...goalFields, status: z.enum(["active", "archived"]) }).partial();
export const contributionSchema = z.object({
  amount,
  kind: z.enum(["deposit", "withdrawal"]).default("deposit"),
  date: dateField,
  fromAccount: optionalId,
  note: text(200).default(""),
});

const contactFields = {
  name: requiredText("Contact name", 120),
  kind: z.enum(["customer", "vendor", "both"]),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  phone: text(30),
  taxId: text(30),
  address: text(300),
  notes: text(500),
};
export const contactSchema = z.object({
  ...contactFields,
  kind: contactFields.kind.default("customer"),
  email: contactFields.email.default(""),
  phone: contactFields.phone.default(""),
  taxId: contactFields.taxId.default(""),
  address: contactFields.address.default(""),
  notes: contactFields.notes.default(""),
});
export const updateContactSchema = z.object(contactFields).partial();

export const invoiceSchema = z.object({
  contact: objectId,
  items: z.array(z.object({
    description: requiredText("Item description", 200),
    quantity: z.coerce.number().min(0.01).max(1e6),
    unitPrice: amount,
  })).min(1, "Add at least one item").max(50),
  discount: nonNegativeAmount.default(0),
  taxPercent: z.coerce.number().min(0).max(100).default(0),
  issueDate: dateField,
  dueDate: dateField,
  category: requiredText("Category", 60).default("Business income"),
  notes: text(1000).default(""),
  draft: z.boolean().default(false),
}).refine((d) => d.dueDate >= d.issueDate, { path: ["dueDate"], message: "Due date must be on or after the issue date" });

export const invoiceQuery = z.object({
  ...listQuery,
  status: z.enum(["draft", "unpaid", "partial", "paid", "cancelled", "overdue"]).optional(),
  contact: optionalId,
});
export const invoicePaymentSchema = z.object({
  amount,
  account: objectId,
  date: dateField,
  paymentMethod,
  referenceNumber: text(60).default(""),
});

export const ruleSchema = z.object({
  keyword: requiredText("Keyword", 60),
  kind: z.enum(["income", "expense"]),
  category: requiredText("Category", 60),
  tags: tagsField.default([]),
});
export const updateRuleSchema = z.object({ isActive: z.boolean() });

export const calendarQuery = z.object({ month: monthField.optional() });
export const searchQuery = z.object({ q: z.string().trim().min(2, "Type at least 2 characters").max(80) });
export const forecastQuery = z.object({ days: z.coerce.number().int().min(7).max(180).default(60) });
export const copyBudgetSchema = z.object({ month: monthField });

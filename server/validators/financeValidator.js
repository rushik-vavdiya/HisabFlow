import { z } from "zod";
import { BILL_TYPES, PLAN_FEATURES, RECURRENCE } from "../config/constants.js";
import { amount, dateField, nonNegativeAmount, optionalDate, optionalId, paymentMethod, requiredText, text, listQuery } from "./common.js";

export const monthField = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM");

export const budgetSchema = z.object({
  month: monthField,
  category: requiredText("Category", 60),
  limit: amount,
  alertPercent: z.coerce.number().int().min(1).max(100).default(80),
});
export const budgetQuery = z.object({ month: monthField.optional() });

export const recurringSchema = z
  .object({
    name: requiredText("Name"),
    kind: z.enum(["income", "expense", "bill", "emi"]),
    amount: nonNegativeAmount.default(0),
    category: text(60).default("Other expenses"),
    billType: z.enum(BILL_TYPES.filter((type) => type !== "credit_card")).default("custom"),
    account: optionalId,
    loan: optionalId,
    paymentMethod,
    frequency: z.enum(RECURRENCE),
    customIntervalDays: z.coerce.number().int().min(1).max(3650).default(30),
    startDate: dateField,
    endDate: optionalDate,
  })
  .refine((d) => d.kind === "emi" || d.amount > 0, { path: ["amount"], message: "Enter an amount" })
  .refine((d) => d.kind === "bill" || d.account, { path: ["account"], message: "Choose an account" })
  .refine((d) => d.kind !== "emi" || d.loan, { path: ["loan"], message: "Choose a loan" })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, { path: ["endDate"], message: "End date must be after the start date" });

export const updateRecurringSchema = z.object({
  name: requiredText("Name").optional(),
  amount: amount.optional(),
  isActive: z.boolean().optional(),
});

const billingCycle = z.enum(["monthly", "yearly"]);
const access = z.array(z.enum(Object.keys(PLAN_FEATURES))).transform((keys) => [...new Set(keys)]);
export const changePlanSchema = z.object({ planCode: z.string().min(1).max(40), billingCycle: billingCycle.default("monthly") });

const limits = z.object({
  accounts: z.coerce.number().int().min(0),
  loans: z.coerce.number().int().min(0),
  members: z.coerce.number().int().min(1),
  transactionsPerMonth: z.coerce.number().int().min(0),
  bills: z.coerce.number().int().min(0),
});

export const planSchema = z.object({
  code: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{2,30}$/, "Use lowercase letters and numbers"),
  name: requiredText("Plan name", 60),
  description: text(160).default(""),
  price: nonNegativeAmount,
  yearlyPrice: nonNegativeAmount.default(0),
  access: access.default([]),
  interval: z.enum(["monthly", "yearly"]).default("monthly"),
  limits,
  features: z.array(text(100)).max(20).default([]),
  isActive: z.boolean().default(true),
});

export const updatePlanSchema = z.object({
  name: requiredText("Plan name", 60).optional(),
  description: text(160).optional(),
  price: nonNegativeAmount.optional(),
  yearlyPrice: nonNegativeAmount.optional(),
  access: access.optional(),
  interval: z.enum(["monthly", "yearly"]).optional(),
  limits: limits.partial().optional(),
  features: z.array(text(100)).max(20).optional(),
  isActive: z.boolean().optional(),
});

export const adminListQuery = z.object(listQuery);
export const messageStatusSchema = z.object({ isResolved: z.boolean() });
export const adminUserSchema = z.object({ role: z.enum(["user", "super_admin"]).optional(), isActive: z.boolean().optional() });
export const adminWorkspaceSchema = z.object({ isActive: z.boolean() });
export const adminSubscriptionSchema = z.object({ planCode: z.string().max(40).optional(), billingCycle: billingCycle.optional(), status: z.enum(["active", "cancelled", "expired"]).optional() });

import { z } from "zod";
import { PAYMENT_METHODS } from "../config/constants.js";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
export const optionalId = z.preprocess((value) => (value === "" || value === null ? undefined : value), objectId.optional());

// Money arrives as whole paise
export const amount = z.coerce.number().int("Amount must be whole paise").positive("Amount must be greater than zero").max(1e13);
export const nonNegativeAmount = z.coerce.number().int("Amount must be whole paise").min(0).max(1e13);

export const dateField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Invalid date");

export const optionalDate = z.preprocess((value) => (value === "" || value === null ? undefined : value), dateField.optional());

export const text = (max = 120) => z.string().trim().max(max);
export const requiredText = (label, max = 120) => z.string().trim().min(1, `${label} is required`).max(max);

export const paymentMethod = z.enum(PAYMENT_METHODS).default("other");
export const attachmentId = optionalId;

export const listQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(80).optional(),
  sort: z.string().max(40).optional(),
};

export const rangeQuery = z
  .object({
    range: z.enum(["today", "this_week", "this_month", "last_month", "this_year", "custom"]).default("this_month"),
    from: optionalDate,
    to: optionalDate,
  })
  .refine((q) => q.range !== "custom" || (q.from && q.to && q.from <= q.to), "Choose a valid custom date range");

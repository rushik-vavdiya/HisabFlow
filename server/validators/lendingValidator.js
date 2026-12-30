import { z } from "zod";
import { amount, dateField, optionalDate, optionalId, requiredText, text } from "./common.js";

const phone = text(20).regex(/^[+\d\s()-]*$/, "Enter a valid phone number");

export const lendingQuery = z.object({
  view: z.enum(["all", "receive", "pay", "due", "settled"]).default("all"),
  search: z.string().trim().max(80).optional(),
});

export const partySchema = z.object({
  name: requiredText("Name", 80),
  phone: phone.default(""),
  notes: text(500).default(""),
});

export const updatePartySchema = z.object({
  name: requiredText("Name", 80).optional(),
  phone: phone.optional(),
  notes: text(500).optional(),
  // An empty string removes the reminder
  dueDate: z.union([z.literal(""), dateField]).optional(),
  smsReminder: z.boolean().optional(),
});

export const smsSettingSchema = z.object({
  username: requiredText("Username", 120).regex(/^[^:\s]+$/, "Enter the username exactly as the app shows it"),
  password: requiredText("Password", 200),
});

export const smsTestSchema = z.object({ phone: requiredText("Mobile number", 20).pipe(phone) });

export const entrySchema = z
  .object({
    party: optionalId,
    name: text(80).optional(),
    phone: phone.default(""),
    kind: z.enum(["gave", "got"]),
    amount,
    date: dateField,
    dueDate: optionalDate,
    smsReminder: z.boolean().optional(),
    account: optionalId,
    note: text(200).default(""),
  })
  .refine((v) => v.party || v.name, { message: "Choose a person or enter a name", path: ["name"] });


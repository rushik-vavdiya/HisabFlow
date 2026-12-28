import mongoose from "mongoose";
import { BILL_TYPES, PAYMENT_METHODS, RECURRENCE } from "../config/constants.js";
import { ObjectId, workspaceRef, userRef, paise } from "./shared.js";

const recurringSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: ["income", "expense", "bill", "emi"], required: true },
    amount: paise(),
    category: { type: String, default: "Other expenses" },
    billType: { type: String, enum: BILL_TYPES, default: "custom" },
    account: { type: ObjectId, ref: "Account" },
    loan: { type: ObjectId, ref: "Loan" },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: "bank_transfer" },
    frequency: { type: String, enum: RECURRENCE, required: true },
    customIntervalDays: { type: Number, default: 30, min: 1 },
    startDate: { type: Date, required: true },
    endDate: Date,
    nextRunDate: { type: Date, required: true },
    occurrences: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    lastError: { type: String, default: "" },
    createdBy: userRef,
  },
  { timestamps: true }
);
recurringSchema.index({ isActive: 1, nextRunDate: 1 });

export const Recurring = mongoose.model("Recurring", recurringSchema);

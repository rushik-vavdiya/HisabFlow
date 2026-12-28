import mongoose from "mongoose";
import { BILL_TYPES, PAYMENT_METHODS } from "../config/constants.js";
import { ObjectId, workspaceRef, userRef, paise, attachmentSchema } from "./shared.js";

const billPaymentSchema = new mongoose.Schema({
  amount: paise(),
  date: Date,
  account: { type: ObjectId, ref: "Account" },
  paymentMethod: { type: String, enum: PAYMENT_METHODS },
  transaction: { type: ObjectId, ref: "Transaction" },
  createdBy: userRef,
});

const billSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: BILL_TYPES, default: "custom" },
    vendor: { type: String, trim: true, default: "" },
    category: { type: String, default: "Other expenses" },
    amount: paise({ required: true, min: 1 }),
    paidAmount: paise(),
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ["unpaid", "partial", "paid", "cancelled"], default: "unpaid" },
    creditCard: { type: ObjectId, ref: "Account" },
    notes: { type: String, default: "" },
    attachment: attachmentSchema,
    payments: [billPaymentSchema],
    recurring: { type: ObjectId, ref: "Recurring" },
    occurrenceId: String,
    createdBy: userRef,
  },
  { timestamps: true }
);
billSchema.index({ workspace: 1, dueDate: 1 });
billSchema.index({ workspace: 1, occurrenceId: 1 }, { unique: true, partialFilterExpression: { occurrenceId: { $type: "string" } } });

export const Bill = mongoose.model("Bill", billSchema);

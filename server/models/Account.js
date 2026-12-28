import mongoose from "mongoose";
import { ACCOUNT_TYPES } from "../config/constants.js";
import { ObjectId, workspaceRef, userRef, paise } from "./shared.js";

const cardSchema = new mongoose.Schema(
  {
    creditLimit: paise(),
    statementDay: { type: Number, min: 1, max: 31, default: 1 },
    dueDay: { type: Number, min: 1, max: 31, default: 20 },
    minimumDuePercent: { type: Number, min: 0, max: 100, default: 5 },
    interestRate: { type: Number, min: 0, max: 100, default: 36 },
    lateFee: paise(),
  },
  { _id: false }
);

const reconciliationSchema = new mongoose.Schema({
  date: Date,
  statementBalance: paise(),
  bookBalance: paise(),
  difference: paise(),
  note: String,
  transaction: { type: ObjectId, ref: "Transaction" },
  createdBy: userRef,
});

// balance is signed: positive is money owned, negative on a credit card is debt
const accountSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    name: { type: String, required: true, trim: true, maxlength: 80 },
    type: { type: String, enum: ACCOUNT_TYPES, required: true },
    institution: { type: String, trim: true, default: "" },
    accountNumber: { type: String, trim: true, default: "" },
    openingBalance: paise(),
    balance: paise(),
    card: cardSchema,
    reconciliations: [reconciliationSchema],
    isArchived: { type: Boolean, default: false },
    createdBy: userRef,
  },
  { timestamps: true }
);

export const Account = mongoose.model("Account", accountSchema);

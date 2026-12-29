import mongoose from "mongoose";
import { INTEREST_METHODS, LOAN_FREQUENCIES, PAYMENT_METHODS } from "../config/constants.js";
import { ObjectId, workspaceRef, userRef, paise, attachmentSchema } from "./shared.js";

// Snapshot of the terms used for each schedule version
const scheduleVersionSchema = new mongoose.Schema(
  {
    version: Number,
    reason: String,
    principal: paise(),
    interestRate: Number,
    interestMethod: String,
    installments: Number,
    emiAmount: paise(),
    totalInterest: paise(),
    createdAt: { type: Date, default: Date.now },
    createdBy: { type: ObjectId, ref: "User" },
  },
  { _id: false }
);

const loanSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    type: { type: String, enum: ["borrowed", "lent"], required: true },
    name: { type: String, required: true, trim: true },
    partyName: { type: String, required: true, trim: true },
    partyType: { type: String, enum: ["bank", "institution", "friend", "family", "business", "other"], default: "bank" },
    partyContact: { type: String, default: "" },
    referenceNumber: { type: String, default: "" },
    principal: paise({ required: true, min: 1 }),
    remainingPrincipal: paise(),
    principalPaid: paise(),
    interestPaid: paise(),
    feesPaid: paise(),
    totalPaid: paise(),
    interestRate: { type: Number, default: 0, min: 0, max: 100 },
    interestMethod: { type: String, enum: INTEREST_METHODS, default: "reducing" },
    startDate: { type: Date, required: true },
    endDate: Date,
    firstEmiDate: { type: Date, required: true },
    nextPaymentDate: Date,
    installments: { type: Number, required: true, min: 1 },
    frequency: { type: String, enum: LOAN_FREQUENCIES, default: "monthly" },
    customIntervalDays: { type: Number, default: 30 },
    emiAmount: paise(),
    totalInterest: paise(),
    account: { type: ObjectId, ref: "Account", required: true },
    lateFee: paise(),
    allowHoliday: { type: Boolean, default: false },
    maxHolidays: { type: Number, default: 0 },
    holidaysUsed: { type: Number, default: 0 },
    status: { type: String, enum: ["active", "completed", "closed"], default: "active" },
    closedAt: Date,
    scheduleVersion: { type: Number, default: 1 },
    scheduleVersions: [scheduleVersionSchema],
    documents: [attachmentSchema],
    notes: { type: String, default: "" },
    createdBy: userRef,
  },
  { timestamps: true }
);
loanSchema.index({ workspace: 1, status: 1 });

const installmentSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    loan: { type: ObjectId, ref: "Loan", required: true },
    scheduleVersion: { type: Number, required: true },
    number: { type: Number, required: true },
    dueDate: { type: Date, required: true },
    openingPrincipal: paise(),
    emiAmount: paise(),
    principalComponent: paise(),
    interestComponent: paise(),
    closingPrincipal: paise(),
    lateFee: paise(),
    paidAmount: paise(),
    paidPrincipal: paise(),
    paidInterest: paise(),
    paidLateFee: paise(),
    remainingAmount: paise(),
    status: { type: String, enum: ["pending", "partial", "paid", "overdue", "holiday", "superseded", "settled"], default: "pending" },
    isCurrent: { type: Boolean, default: true },
    paidAt: Date,
  },
  { timestamps: true }
);
installmentSchema.index({ loan: 1, scheduleVersion: 1, number: 1 }, { unique: true });
installmentSchema.index({ workspace: 1, isCurrent: 1, dueDate: 1 });
installmentSchema.index({ workspace: 1, isCurrent: 1, status: 1, dueDate: 1 });

const loanPaymentSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    loan: { type: ObjectId, ref: "Loan", required: true, index: true },
    installment: { type: ObjectId, ref: "Installment" },
    kind: { type: String, enum: ["emi", "prepayment", "closure"], required: true },
    amount: paise(),
    principal: paise(),
    interest: paise(),
    lateFee: paise(),
    account: { type: ObjectId, ref: "Account", required: true },
    paymentMethod: { type: String, enum: PAYMENT_METHODS },
    date: { type: Date, required: true },
    referenceNumber: { type: String, default: "" },
    transactions: [{ type: ObjectId, ref: "Transaction" }],
    createdBy: userRef,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Loan = mongoose.model("Loan", loanSchema);
export const Installment = mongoose.model("Installment", installmentSchema);
export const LoanPayment = mongoose.model("LoanPayment", loanPaymentSchema);

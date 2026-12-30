import mongoose from "mongoose";
import { PAYMENT_METHODS, TRANSACTION_TYPES } from "../config/constants.js";
import { ObjectId, workspaceRef, userRef, paise, attachmentSchema } from "./shared.js";

const transactionSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    type: { type: String, enum: Object.keys(TRANSACTION_TYPES), required: true },
    classification: { type: String, required: true },
    direction: { type: String, enum: ["in", "out"], required: true },
    amount: paise({ required: true, min: 1 }),
    // Signed effect on income/expense totals: reversals are negative
    signedAmount: paise({ required: true }),
    account: { type: ObjectId, ref: "Account", required: true },
    toAccount: { type: ObjectId, ref: "Account" },
    category: { type: String, trim: true, default: "Uncategorized" },
    subcategory: { type: String, trim: true, default: "" },
    source: { type: String, trim: true, default: "" },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: "other" },
    date: { type: Date, required: true },
    description: { type: String, trim: true, default: "" },
    referenceNumber: { type: String, trim: true, default: "" },
    tags: { type: [String], default: [] },
    attachment: attachmentSchema,
    loan: { type: ObjectId, ref: "Loan" },
    installment: { type: ObjectId, ref: "Installment" },
    bill: { type: ObjectId, ref: "Bill" },
    invoice: { type: ObjectId, ref: "Invoice" },
    goal: { type: ObjectId, ref: "Goal" },
    recurring: { type: ObjectId, ref: "Recurring" },
    party: { type: ObjectId, ref: "Party" },
    occurrenceId: String,
    groupId: String,
    isReversal: { type: Boolean, default: false },
    reversalOf: { type: ObjectId, ref: "Transaction" },
    reversedBy: { type: ObjectId, ref: "Transaction" },
    correctionOf: { type: ObjectId, ref: "Transaction" },
    createdBy: userRef,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Newest-first lists, in the two orders the pages ask for
transactionSchema.index({ workspace: 1, date: -1, _id: -1 });
transactionSchema.index({ workspace: 1, date: -1, createdAt: -1 });
transactionSchema.index({ workspace: 1, account: 1, date: -1 });
// Income and expense totals can be answered from this index alone
transactionSchema.index({ workspace: 1, classification: 1, date: -1, category: 1, signedAmount: 1 });
transactionSchema.index({ workspace: 1, occurrenceId: 1 }, { unique: true, partialFilterExpression: { occurrenceId: { $type: "string" } } });

// Ledger entries are immutable; only the reversal link may be set once
transactionSchema.pre("save", function () {
  if (this.isNew) return;
  const changed = this.modifiedPaths().filter((path) => path !== "reversedBy");
  if (changed.length) throw new Error("Transactions are immutable");
});
for (const hook of ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "deleteOne", "deleteMany", "findOneAndDelete"]) {
  transactionSchema.pre(hook, function () {
    throw new Error("Transactions are immutable");
  });
}

export const Transaction = mongoose.model("Transaction", transactionSchema);

const categorySchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: ["income", "expense"], required: true },
    subcategories: [{ type: String, trim: true }],
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);
categorySchema.index({ workspace: 1, kind: 1, name: 1 }, { unique: true });

export const Category = mongoose.model("Category", categorySchema);

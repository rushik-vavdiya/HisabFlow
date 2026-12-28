import mongoose from "mongoose";
import { PAYMENT_METHODS } from "../config/constants.js";
import { ObjectId, workspaceRef, userRef, paise } from "./shared.js";

const contributionSchema = new mongoose.Schema({
  amount: paise(),
  kind: { type: String, enum: ["deposit", "withdrawal"], default: "deposit" },
  date: Date,
  note: { type: String, default: "" },
  transaction: { type: ObjectId, ref: "Transaction" },
  createdBy: userRef,
});

// Savings goal. Contributions earmark money and may move it between accounts.
const goalSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ["emergency", "travel", "home", "vehicle", "education", "retirement", "business", "other"], default: "other" },
    targetAmount: paise({ required: true, min: 1 }),
    savedAmount: paise({ min: 0 }),
    targetDate: { type: Date, required: true },
    account: { type: ObjectId, ref: "Account" },
    status: { type: String, enum: ["active", "achieved", "archived"], default: "active" },
    notes: { type: String, default: "" },
    contributions: [contributionSchema],
    createdBy: userRef,
  },
  { timestamps: true }
);
goalSchema.index({ workspace: 1, status: 1 });

const contactSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: ["customer", "vendor", "both"], default: "customer" },
    email: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    taxId: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    notes: { type: String, default: "" },
    createdBy: userRef,
  },
  { timestamps: true }
);
contactSchema.index({ workspace: 1, name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

const invoiceItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0.01 },
    unitPrice: paise(),
    amount: paise(),
  },
  { _id: false }
);

const invoicePaymentSchema = new mongoose.Schema({
  amount: paise(),
  date: Date,
  account: { type: ObjectId, ref: "Account" },
  paymentMethod: { type: String, enum: PAYMENT_METHODS },
  transaction: { type: ObjectId, ref: "Transaction" },
  createdBy: userRef,
});

const invoiceSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    number: { type: String, required: true },
    contact: { type: ObjectId, ref: "Contact", required: true },
    items: [invoiceItemSchema],
    subtotal: paise(),
    discount: paise(),
    taxPercent: { type: Number, default: 0, min: 0, max: 100 },
    taxAmount: paise(),
    total: paise({ required: true, min: 1 }),
    paidAmount: paise(),
    issueDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    category: { type: String, default: "Business income" },
    status: { type: String, enum: ["draft", "unpaid", "partial", "paid", "cancelled"], default: "unpaid" },
    notes: { type: String, default: "" },
    payments: [invoicePaymentSchema],
    createdBy: userRef,
  },
  { timestamps: true }
);
invoiceSchema.index({ workspace: 1, number: 1 }, { unique: true });
invoiceSchema.index({ workspace: 1, dueDate: 1 });

const counterSchema = new mongoose.Schema({
  workspace: workspaceRef,
  name: { type: String, required: true },
  value: { type: Number, default: 0 },
});
counterSchema.index({ workspace: 1, name: 1 }, { unique: true });

// Assigns a category when a description or payee contains a keyword
const ruleSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    keyword: { type: String, required: true, trim: true },
    kind: { type: String, enum: ["income", "expense"], required: true },
    category: { type: String, required: true, trim: true },
    tags: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    createdBy: userRef,
  },
  { timestamps: true }
);

export const Goal = mongoose.model("Goal", goalSchema);
export const Contact = mongoose.model("Contact", contactSchema);
export const Invoice = mongoose.model("Invoice", invoiceSchema);
export const Counter = mongoose.model("Counter", counterSchema);
export const CategoryRule = mongoose.model("CategoryRule", ruleSchema);

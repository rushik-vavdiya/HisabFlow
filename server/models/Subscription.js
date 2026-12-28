import mongoose from "mongoose";
import { PLAN_FEATURES } from "../config/constants.js";
import { ObjectId, workspaceRef, paise } from "./shared.js";

const planSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true },
    description: { type: String, trim: true, default: "" },
    // price is the monthly amount; yearlyPrice is charged for a yearly cycle
    price: paise({ min: 0 }),
    yearlyPrice: paise({ min: 0 }),
    interval: { type: String, enum: ["monthly", "yearly"], default: "monthly" },
    access: { type: [{ type: String, enum: Object.keys(PLAN_FEATURES) }], default: [] },
    limits: {
      accounts: { type: Number, default: 5 },
      loans: { type: Number, default: 5 },
      members: { type: Number, default: 2 },
      transactionsPerMonth: { type: Number, default: 500 },
      bills: { type: Number, default: 20 },
    },
    features: [String],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const subscriptionSchema = new mongoose.Schema(
  {
    workspace: { type: ObjectId, ref: "Workspace", required: true, unique: true },
    plan: { type: ObjectId, ref: "Plan", required: true },
    billingCycle: { type: String, enum: ["monthly", "yearly"], default: "monthly" },
    status: { type: String, enum: ["active", "cancelled", "expired"], default: "active" },
    currentPeriodStart: { type: Date, default: Date.now },
    currentPeriodEnd: Date,
    autoRenew: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const paymentSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    plan: { type: ObjectId, ref: "Plan", required: true },
    amount: paise(),
    billingCycle: { type: String, enum: ["monthly", "yearly"], default: "monthly" },
    status: { type: String, enum: ["paid", "failed"], required: true },
    gateway: String,
    gatewayReference: String,
    kind: { type: String, enum: ["purchase", "renewal"], default: "purchase" },
    paidBy: { type: ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const Plan = mongoose.model("Plan", planSchema);
export const Subscription = mongoose.model("Subscription", subscriptionSchema);
export const SubscriptionPayment = mongoose.model("SubscriptionPayment", paymentSchema);

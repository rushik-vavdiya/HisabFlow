import mongoose from "mongoose";
import { workspaceRef, userRef, paise } from "./shared.js";

// One budget per category per month; category "All" is the overall monthly budget
const budgetSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    month: { type: String, required: true },
    category: { type: String, required: true, trim: true },
    limit: paise({ required: true, min: 1 }),
    alertPercent: { type: Number, default: 80, min: 1, max: 100 },
    createdBy: userRef,
  },
  { timestamps: true }
);
budgetSchema.index({ workspace: 1, month: 1, category: 1 }, { unique: true });

export const Budget = mongoose.model("Budget", budgetSchema);

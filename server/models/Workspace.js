import mongoose from "mongoose";
import { WORKSPACE_ROLES } from "../config/roles.js";

const { ObjectId } = mongoose.Schema.Types;

const memberSchema = new mongoose.Schema({
  user: { type: ObjectId, ref: "User", required: true },
  role: { type: String, enum: Object.values(WORKSPACE_ROLES), required: true },
  joinedAt: { type: Date, default: Date.now },
});

const invitationSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true },
  role: { type: String, enum: Object.values(WORKSPACE_ROLES), required: true },
  tokenHash: { type: String, required: true },
  invitedBy: { type: ObjectId, ref: "User" },
  expiresAt: { type: Date, required: true },
});

const workspaceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    type: { type: String, enum: ["personal", "business"], default: "personal" },
    currency: { type: String, default: "INR" },
    owner: { type: ObjectId, ref: "User", required: true },
    members: [memberSchema],
    invitations: [invitationSchema],
    isActive: { type: Boolean, default: true },
    reminderDays: { type: Number, default: 3, min: 0, max: 30 },
    // Paise. Alert each time the total balance falls by this much; 0 turns it off.
    balanceAlertStep: { type: Number, default: 100000, min: 0 },
    balanceAlertMark: Number,
  },
  { timestamps: true }
);
workspaceSchema.index({ "members.user": 1 });
workspaceSchema.index({ "invitations.tokenHash": 1 });

export const Workspace = mongoose.model("Workspace", workspaceSchema);

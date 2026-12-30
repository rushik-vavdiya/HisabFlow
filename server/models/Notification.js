import mongoose from "mongoose";
import { workspaceRef } from "./shared.js";

const notificationSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    type: { type: String, enum: ["bill", "emi", "budget", "card", "recurring", "goal", "invoice", "lending", "system"], required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String, default: "/dashboard" },
    dedupeKey: { type: String, required: true },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);
notificationSchema.index({ workspace: 1, dedupeKey: 1 }, { unique: true });
notificationSchema.index({ workspace: 1, createdAt: -1 });
notificationSchema.index({ workspace: 1, isRead: 1 });

export const Notification = mongoose.model("Notification", notificationSchema);

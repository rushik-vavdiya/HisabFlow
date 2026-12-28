import mongoose from "mongoose";
import { ObjectId, workspaceRef, userRef } from "./shared.js";

// Stores the result of each financial write so retries are not applied twice
const idempotencySchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    key: { type: String, required: true },
    operation: { type: String, required: true },
    result: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);
idempotencySchema.index({ workspace: 1, key: 1 }, { unique: true });

const auditSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    user: userRef,
    action: { type: String, required: true },
    entity: String,
    entityId: ObjectId,
    details: mongoose.Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Idempotency = mongoose.model("Idempotency", idempotencySchema);
export const AuditLog = mongoose.model("AuditLog", auditSchema);

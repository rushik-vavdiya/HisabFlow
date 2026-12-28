import mongoose from "mongoose";
import { workspaceRef, userRef } from "./shared.js";

const attachmentSchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    fileName: { type: String, required: true, unique: true },
    originalName: String,
    mimeType: String,
    size: Number,
    createdBy: userRef,
  },
  { timestamps: true }
);

export const Attachment = mongoose.model("Attachment", attachmentSchema);

import mongoose from "mongoose";

export const { ObjectId } = mongoose.Schema.Types;

export const workspaceRef = { type: ObjectId, ref: "Workspace", required: true, index: true };
export const userRef = { type: ObjectId, ref: "User", required: true };

// Integer paise field
export const paise = (extra = {}) => ({
  type: Number,
  default: 0,
  validate: { validator: Number.isSafeInteger, message: "Amount must be whole paise" },
  ...extra,
});

export const attachmentSchema = new mongoose.Schema(
  { fileName: String, originalName: String, mimeType: String, size: Number },
  { _id: false }
);

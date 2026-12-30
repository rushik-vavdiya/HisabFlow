import mongoose from "mongoose";
import { workspaceRef } from "./shared.js";

// A workspace's own SMS gateway login. The password is stored encrypted.
const smsSettingSchema = new mongoose.Schema(
  {
    workspace: { ...workspaceRef, index: { unique: true } },
    username: { type: String, required: true, trim: true },
    password: { type: String, required: true },
  },
  { timestamps: true }
);

export const SmsSetting = mongoose.model("SmsSetting", smsSettingSchema);

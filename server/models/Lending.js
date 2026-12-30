import mongoose from "mongoose";
import { ObjectId, workspaceRef, userRef, paise } from "./shared.js";

// "gave" is money handed to the person, "got" is money received from them
const entrySchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["gave", "got"], required: true },
    amount: paise({ required: true, min: 1 }),
    date: { type: Date, required: true },
    note: { type: String, default: "" },
    account: { type: ObjectId, ref: "Account" },
    transaction: { type: ObjectId, ref: "Transaction" },
    isReversed: { type: Boolean, default: false },
    createdBy: userRef,
  },
  { timestamps: true }
);

// Running account with one person. A positive balance means they owe us.
const partySchema = new mongoose.Schema(
  {
    workspace: workspaceRef,
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: "" },
    notes: { type: String, default: "" },
    balance: paise(),
    // When to remind about the open balance
    dueDate: Date,
    // Text them when the date arrives
    smsReminder: { type: Boolean, default: false },
    // The reminder date already texted
    smsSentFor: Date,
    smsSentAt: Date,
    smsError: String,
    entries: [entrySchema],
    createdBy: userRef,
  },
  { timestamps: true }
);
partySchema.index({ workspace: 1, name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });
partySchema.index({ workspace: 1, dueDate: 1 });

export const Party = mongoose.model("Party", partySchema);

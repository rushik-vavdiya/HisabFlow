import mongoose from "mongoose";
import { ObjectId, userRef } from "./shared.js";

// One browser that agreed to receive notifications, tied to the login it was enabled from
const subscriptionSchema = new mongoose.Schema(
  {
    user: userRef,
    session: { type: ObjectId, required: true },
    endpoint: { type: String, required: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
  },
  { timestamps: true }
);
subscriptionSchema.index({ endpoint: 1 }, { unique: true });
subscriptionSchema.index({ user: 1 });

// The server's signing key pair, created once
const pushKeySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  publicKey: { type: String, required: true },
  privateKey: { type: String, required: true },
});

export const PushSubscription = mongoose.model("PushSubscription", subscriptionSchema);
export const PushKey = mongoose.model("PushKey", pushKeySchema);

import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

// One row per logged-in device; only hashes of refresh tokens are stored
const sessionSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    previousTokenHash: { type: String, index: true, sparse: true },
    rotatedAt: Date,
    userAgent: { type: String, default: "" },
    ip: { type: String, default: "" },
    lastUsedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OTP_PURPOSE = { VERIFY_EMAIL: "verify_email", RESET_PASSWORD: "reset_password" };

// One active hashed OTP per user and purpose
const otpSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true },
    purpose: { type: String, enum: Object.values(OTP_PURPOSE), required: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    sentAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);
otpSchema.index({ user: 1, purpose: 1 }, { unique: true });
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session = mongoose.model("Session", sessionSchema);
export const Otp = mongoose.model("Otp", otpSchema);

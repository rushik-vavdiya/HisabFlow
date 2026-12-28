import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { PLATFORM_ROLES } from "../config/roles.js";
import { isTest } from "../config/env.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: "" },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(PLATFORM_ROLES), default: PLATFORM_ROLES.USER },
    isEmailVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    emailNotifications: { type: Boolean, default: true },
    lastLoginAt: Date,
    passwordChangedAt: Date,
  },
  { timestamps: true }
);

// Hashes the password whenever it changes
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, isTest ? 4 : 12);
  if (!this.isNew) this.passwordChangedAt = new Date();
});

userSchema.methods.checkPassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

export const User = mongoose.model("User", userSchema);

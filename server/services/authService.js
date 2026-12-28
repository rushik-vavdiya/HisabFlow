import crypto from "node:crypto";
import { User } from "../models/User.js";
import { Session, Otp, OTP_PURPOSE } from "../models/Session.js";
import { Workspace } from "../models/Workspace.js";
import { env } from "../config/env.js";
import { PLATFORM_ROLES } from "../config/roles.js";
import { sendMail, emailTemplate, escapeHtml } from "../config/mailer.js";
import { apiError } from "../utils/api.js";
import { createSession, rotateSession, deleteSession, deleteAllSessions, signAccessToken } from "./tokenService.js";
import { ensureDefaultWorkspace } from "./workspaceService.js";

const MAX_ATTEMPTS = 5;
const RESEND_WAIT_SECONDS = 60;

const hashCode = (code) => crypto.createHmac("sha256", env.JWT_ACCESS_SECRET).update(code).digest("hex");

// Creates a fresh 6-digit code for a user
const createOtp = async (userId, purpose) => {
  const existing = await Otp.findOne({ user: userId, purpose });
  if (existing) {
    const wait = Math.ceil(RESEND_WAIT_SECONDS - (Date.now() - existing.sentAt.getTime()) / 1000);
    if (wait > 0) throw apiError(429, `Please wait ${wait}s before asking for a new code`, { code: "OTP_COOLDOWN" });
  }
  const code = crypto.randomInt(100000, 1000000).toString();
  await Otp.findOneAndUpdate(
    { user: userId, purpose },
    { codeHash: hashCode(code), attempts: 0, sentAt: new Date(), expiresAt: new Date(Date.now() + env.OTP_EXPIRES_MINUTES * 60000) },
    { upsert: true }
  );
  return code;
};

// Checks a code and consumes it on success
const verifyOtp = async (userId, purpose, code) => {
  const otp = await Otp.findOneAndUpdate({ user: userId, purpose, expiresAt: { $gt: new Date() } }, { $inc: { attempts: 1 } }, { returnDocument: "after" });
  if (!otp) throw apiError(400, "Code expired. Please request a new one.", { code: "OTP_EXPIRED" });

  if (!crypto.timingSafeEqual(Buffer.from(otp.codeHash), Buffer.from(hashCode(code)))) {
    if (otp.attempts >= MAX_ATTEMPTS) {
      await otp.deleteOne();
      throw apiError(429, "Too many wrong tries. Please request a new code.", { code: "OTP_EXPIRED" });
    }
    throw apiError(400, `Wrong code. ${MAX_ATTEMPTS - otp.attempts} tries left.`, { code: "OTP_INVALID" });
  }
  const consumed = await Otp.deleteOne({ _id: otp._id, codeHash: otp.codeHash });
  if (!consumed.deletedCount) throw apiError(400, "Code expired. Please request a new one.", { code: "OTP_EXPIRED" });
};

const sendCode = async (user, purpose) => {
  const code = await createOtp(user._id, purpose);
  const label = purpose === OTP_PURPOSE.VERIFY_EMAIL ? "verification" : "password reset";
  await sendMail({
    to: user.email,
    subject: `${code} is your ${env.APP_NAME} ${label} code`,
    text: `Hi ${user.name}, your ${label} code is ${code}. It expires in ${env.OTP_EXPIRES_MINUTES} minutes.`,
    html: emailTemplate(`Your ${label} code`, `<p>Hi ${escapeHtml(user.name)},</p><p style="font-size:28px;letter-spacing:8px;font-weight:bold">${code}</p><p>This code expires in ${env.OTP_EXPIRES_MINUTES} minutes.</p>`),
  });
};

const sendCodeQuietly = async (user, purpose) => {
  try {
    await sendCode(user, purpose);
  } catch (error) {
    if (error.code !== "OTP_COOLDOWN") throw error;
  }
};

// Starts a session and returns both tokens
const issueTokens = async (user, req) => {
  await ensureDefaultWorkspace(user);
  const { session, token } = await createSession(user._id, req);
  return { user, accessToken: signAccessToken(user, session._id), refreshToken: token };
};

export const register = async (data) => {
  if (await User.exists({ email: data.email })) {
    throw apiError(409, "This email is already registered", { errors: [{ field: "email", message: "This email is already registered" }] });
  }
  const user = await User.create(data);
  await sendCode(user, OTP_PURPOSE.VERIFY_EMAIL);
  return { email: user.email };
};

export const resendVerification = async (email) => {
  const user = await User.findOne({ email });
  if (!user || user.isEmailVerified) return;
  await sendCode(user, OTP_PURPOSE.VERIFY_EMAIL);
};

export const verifyEmail = async ({ email, otp }, req) => {
  const user = await User.findOne({ email });
  if (!user || !user.isActive) throw apiError(400, "Code expired. Please request a new one.");
  if (user.isEmailVerified) throw apiError(400, "Email is already verified. Please log in.");
  await verifyOtp(user._id, OTP_PURPOSE.VERIFY_EMAIL, otp);
  user.isEmailVerified = true;
  user.lastLoginAt = new Date();
  await user.save();
  return issueTokens(user, req);
};

export const login = async ({ email, password }, req) => {
  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await user.checkPassword(password))) throw apiError(401, "Invalid email or password");
  if (!user.isActive) throw apiError(403, "Your account is blocked. Please contact support.", { code: "ACCOUNT_BLOCKED" });
  if (!user.isEmailVerified) {
    await sendCodeQuietly(user, OTP_PURPOSE.VERIFY_EMAIL);
    throw apiError(403, "Please verify your email. We sent you a code.", { code: "EMAIL_NOT_VERIFIED" });
  }
  user.lastLoginAt = new Date();
  await user.save();
  return issueTokens(user, req);
};

export const refresh = async (refreshToken, req) => {
  if (!refreshToken) throw apiError(401, "Please log in", { code: "NO_SESSION" });
  const result = await rotateSession(refreshToken, req);
  if (result?.conflict) throw apiError(409, "Session is being refreshed", { code: "REFRESH_CONFLICT" });
  if (!result) throw apiError(401, "Session expired. Please log in again.", { code: "NO_SESSION" });

  const user = await User.findById(result.session.user);
  if (!user || !user.isActive) {
    await result.session.deleteOne();
    throw apiError(401, "Session expired. Please log in again.", { code: "NO_SESSION" });
  }
  return { user, accessToken: signAccessToken(user, result.session._id), refreshToken: result.token };
};

export const logout = async (refreshToken) => {
  if (refreshToken) await deleteSession(refreshToken);
};

export const logoutAll = (userId) => deleteAllSessions(userId);

export const forgotPassword = async (email) => {
  const user = await User.findOne({ email, isActive: true });
  if (user) await sendCodeQuietly(user, OTP_PURPOSE.RESET_PASSWORD);
};

export const resetPassword = async ({ email, otp, password }) => {
  const user = await User.findOne({ email, isActive: true });
  if (!user) throw apiError(400, "Code expired. Please request a new one.");
  await verifyOtp(user._id, OTP_PURPOSE.RESET_PASSWORD, otp);
  user.password = password;
  user.isEmailVerified = true;
  await user.save();
  await deleteAllSessions(user._id);
};

export const changePassword = async (userId, sessionId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select("+password");
  if (!(await user.checkPassword(currentPassword))) {
    throw apiError(400, "Current password is wrong", { errors: [{ field: "currentPassword", message: "Current password is wrong" }] });
  }
  user.password = newPassword;
  await user.save();
  await deleteAllSessions(user._id, sessionId);
  return { user, accessToken: signAccessToken(user, sessionId) };
};

export const listSessions = async (userId, sessionId) => {
  const sessions = await Session.find({ user: userId }).sort({ lastUsedAt: -1 }).lean();
  return sessions.map((s) => ({ id: String(s._id), userAgent: s.userAgent, ip: s.ip, createdAt: s.createdAt, lastUsedAt: s.lastUsedAt, isCurrent: String(s._id) === String(sessionId) }));
};

export const revokeSession = async (userId, sessionId) => {
  const result = await Session.deleteOne({ _id: sessionId, user: userId });
  if (!result.deletedCount) throw apiError(404, "Session not found");
};

export const updateProfile = async (user, data) => {
  Object.assign(user, data);
  await user.save();
  return user;
};

// Deactivates the user but keeps financial audit history intact
export const deleteAccount = async (userId, password) => {
  const user = await User.findById(userId).select("+password");
  if (!(await user.checkPassword(password))) throw apiError(400, "Password is wrong", { errors: [{ field: "password", message: "Password is wrong" }] });
  if (user.role === PLATFORM_ROLES.SUPER_ADMIN) throw apiError(400, "A super admin account cannot delete itself");

  const owned = await Workspace.find({ owner: user._id });
  if (owned.some((workspace) => workspace.members.length > 1)) throw apiError(400, "Remove other members from your workspaces first");

  await Workspace.updateMany({ owner: user._id }, { isActive: false });
  await Workspace.updateMany({ "members.user": user._id }, { $pull: { members: { user: user._id } } });
  await Promise.all([Session.deleteMany({ user: user._id }), Otp.deleteMany({ user: user._id })]);
  user.isActive = false;
  user.email = `deleted-${user._id}@deleted.invalid`;
  user.name = "Deleted user";
  user.phone = "";
  await user.save();
};

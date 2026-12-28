import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env, isProduction } from "../config/env.js";
import { Session } from "../models/Session.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const REUSE_GRACE_MS = 10 * 1000;

export const REFRESH_COOKIE = "hisabflow_refresh";

const cookieOptions = {
  httpOnly: true,
  secure: isProduction || env.COOKIE_SAME_SITE === "none",
  sameSite: env.COOKIE_SAME_SITE,
  path: "/api/v1/auth",
};

export const setRefreshCookie = (res, token) =>
  res.cookie(REFRESH_COOKIE, token, { ...cookieOptions, maxAge: env.REFRESH_TOKEN_EXPIRES_DAYS * DAY_MS });

export const clearRefreshCookie = (res) => res.clearCookie(REFRESH_COOKIE, cookieOptions);

export const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");
export const randomToken = (bytes = 48) => crypto.randomBytes(bytes).toString("hex");

// Signs a short-lived access token tied to one session
export const signAccessToken = (user, sessionId) =>
  jwt.sign({ sub: String(user._id), sid: String(sessionId), role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });

export const verifyAccessToken = (token) => jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] });

const expiry = () => new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * DAY_MS);
const deviceInfo = (req) => ({ userAgent: (req.get("user-agent") || "").slice(0, 300), ip: req.ip || "" });

// Creates a new device session
export const createSession = async (userId, req) => {
  const token = randomToken();
  const session = await Session.create({ user: userId, tokenHash: hashToken(token), expiresAt: expiry(), ...deviceInfo(req) });
  return { session, token };
};

// Rotates the refresh token and revokes the session if an old token is reused
export const rotateSession = async (oldToken, req) => {
  const oldHash = hashToken(oldToken);
  const token = randomToken();
  const session = await Session.findOneAndUpdate(
    { tokenHash: oldHash, expiresAt: { $gt: new Date() } },
    { tokenHash: hashToken(token), previousTokenHash: oldHash, rotatedAt: new Date(), expiresAt: expiry(), lastUsedAt: new Date(), ...deviceInfo(req) },
    { returnDocument: "after" }
  );
  if (session) return { session, token };

  const reused = await Session.findOne({ previousTokenHash: oldHash });
  if (reused) {
    if (Date.now() - reused.rotatedAt.getTime() < REUSE_GRACE_MS) return { conflict: true };
    await reused.deleteOne();
  }
  return null;
};

export const deleteSession = (token) => Session.deleteOne({ tokenHash: hashToken(token) });

export const deleteAllSessions = (userId, exceptSessionId) =>
  Session.deleteMany({ user: userId, ...(exceptSessionId ? { _id: { $ne: exceptSessionId } } : {}) });

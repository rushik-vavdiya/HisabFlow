import * as authService from "../services/authService.js";
import { REFRESH_COOKIE, setRefreshCookie, clearRefreshCookie } from "../services/tokenService.js";
import { sendResponse } from "../utils/api.js";

const sendLogin = (res, message, { user, accessToken, refreshToken }) => {
  setRefreshCookie(res, refreshToken);
  sendResponse(res, 200, message, { user, accessToken });
};

export const register = async (req, res, next) => {
  try {
    sendResponse(res, 201, "Account created. Check your email for the verification code.", await authService.register(req.body));
  } catch (error) { next(error); }
};

export const verifyEmail = async (req, res, next) => {
  try { sendLogin(res, "Email verified. Welcome!", await authService.verifyEmail(req.body, req)); } catch (error) { next(error); }
};

export const resendVerification = async (req, res, next) => {
  try {
    await authService.resendVerification(req.body.email);
    sendResponse(res, 200, "If this email needs verifying, a new code is on its way.");
  } catch (error) { next(error); }
};

export const login = async (req, res, next) => {
  try { sendLogin(res, "Logged in", await authService.login(req.body, req)); } catch (error) { next(error); }
};

export const refresh = async (req, res, next) => {
  try {
    sendLogin(res, "Token refreshed", await authService.refresh(req.cookies?.[REFRESH_COOKIE], req));
  } catch (error) {
    if (error.code !== "REFRESH_CONFLICT") clearRefreshCookie(res);
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    await authService.logout(req.cookies?.[REFRESH_COOKIE]);
    clearRefreshCookie(res);
    sendResponse(res, 200, "Logged out");
  } catch (error) { next(error); }
};

export const logoutAll = async (req, res, next) => {
  try {
    await authService.logoutAll(req.user._id);
    clearRefreshCookie(res);
    sendResponse(res, 200, "Logged out from all devices");
  } catch (error) { next(error); }
};

export const forgotPassword = async (req, res, next) => {
  try {
    await authService.forgotPassword(req.body.email);
    sendResponse(res, 200, "If an account exists for this email, a reset code is on its way.");
  } catch (error) { next(error); }
};

export const resetPassword = async (req, res, next) => {
  try {
    await authService.resetPassword(req.body);
    clearRefreshCookie(res);
    sendResponse(res, 200, "Password changed. Please log in with your new password.");
  } catch (error) { next(error); }
};

export const changePassword = async (req, res, next) => {
  try {
    sendResponse(res, 200, "Password changed. Other devices were logged out.", await authService.changePassword(req.user._id, req.sessionId, req.body));
  } catch (error) { next(error); }
};

export const getMe = (req, res) => sendResponse(res, 200, "Current user", { user: req.user });

export const listSessions = async (req, res, next) => {
  try { sendResponse(res, 200, "Active devices", { sessions: await authService.listSessions(req.user._id, req.sessionId) }); } catch (error) { next(error); }
};

export const revokeSession = async (req, res, next) => {
  try {
    await authService.revokeSession(req.user._id, req.params.id);
    sendResponse(res, 200, "Device logged out");
  } catch (error) { next(error); }
};

export const updateProfile = async (req, res, next) => {
  try { sendResponse(res, 200, "Profile updated", { user: await authService.updateProfile(req.user, req.body) }); } catch (error) { next(error); }
};

export const deleteAccount = async (req, res, next) => {
  try {
    await authService.deleteAccount(req.user._id, req.body.password);
    clearRefreshCookie(res);
    sendResponse(res, 200, "Your account was deleted");
  } catch (error) { next(error); }
};

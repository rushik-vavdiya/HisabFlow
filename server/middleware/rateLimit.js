import { rateLimit } from "express-rate-limit";
import { isTest } from "../config/env.js";

const limiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => isTest,
    message: { success: false, message, code: "TOO_MANY_REQUESTS" },
  });

export const authLimiter = limiter(30, "Too many attempts. Please try again in 15 minutes.");
export const otpLimiter = limiter(20, "Too many requests. Please try again later.");
export const contactLimiter = limiter(5, "Too many messages. Please try again later.");
export const apiLimiter = limiter(2000, "Too many requests. Please slow down.");

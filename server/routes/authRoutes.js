import { Router } from "express";
import * as auth from "../controllers/authController.js";
import * as schema from "../validators/authValidator.js";
import { validate, checkId } from "../middleware/validate.js";
import { protect } from "../middleware/auth.js";
import { authLimiter, otpLimiter } from "../middleware/rateLimit.js";

const router = Router();
router.param("id", checkId);

router.post("/register", authLimiter, validate(schema.registerSchema), auth.register);
router.post("/login", authLimiter, validate(schema.loginSchema), auth.login);
router.post("/refresh", auth.refresh);
router.post("/logout", auth.logout);
router.post("/verify-email", otpLimiter, validate(schema.verifyEmailSchema), auth.verifyEmail);
router.post("/resend-verification", otpLimiter, validate(schema.emailOnlySchema), auth.resendVerification);
router.post("/forgot-password", otpLimiter, validate(schema.emailOnlySchema), auth.forgotPassword);
router.post("/reset-password", otpLimiter, validate(schema.resetPasswordSchema), auth.resetPassword);

router.get("/me", protect, auth.getMe);
router.post("/change-password", protect, authLimiter, validate(schema.changePasswordSchema), auth.changePassword);
router.post("/logout-all", protect, auth.logoutAll);
router.get("/sessions", protect, auth.listSessions);
router.delete("/sessions/:id", protect, auth.revokeSession);

export const userRoutes = Router();
userRoutes.use(protect);
userRoutes.get("/me", auth.getMe);
userRoutes.patch("/me", validate(schema.updateProfileSchema), auth.updateProfile);
userRoutes.delete("/me", validate(schema.deleteAccountSchema), auth.deleteAccount);

export default router;

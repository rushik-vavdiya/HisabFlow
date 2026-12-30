import { Router } from "express";
import { z } from "zod";
import { PLAN_FEATURES } from "../config/constants.js";
import { CONTACT_TOPICS, ContactMessage } from "../models/ContactMessage.js";
import { listPlans } from "../services/subscriptionService.js";
import { validate } from "../middleware/validate.js";
import { contactLimiter } from "../middleware/rateLimit.js";
import { handle } from "../utils/api.js";
import { emailField, nameField } from "../validators/authValidator.js";

const contactSchema = z.object({
  name: nameField,
  email: emailField,
  topic: z.enum(CONTACT_TOPICS).default("general"),
  message: z.string().trim().min(10, "Write at least 10 characters").max(2000),
});

const router = Router();
router.get("/plans", (req, res, next) => {
  // The same for every visitor, so the CDN may keep it
  res.set("Cache-Control", "public, max-age=60, s-maxage=60, stale-while-revalidate=600");
  next();
}, handle("Plans", async () => ({ plans: await listPlans(), features: PLAN_FEATURES })));
router.post("/contact", contactLimiter, validate(contactSchema), handle("Message sent", async (req) => {
  const saved = await ContactMessage.create(req.body);
  return { id: String(saved._id) };
}, 201));

export default router;

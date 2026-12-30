import { Router } from "express";
import { protect, requireWorkspace } from "../middleware/auth.js";
import authRoutes, { userRoutes } from "./authRoutes.js";
import workspaceRoutes from "./workspaceRoutes.js";
import accountRoutes from "./accountRoutes.js";
import transactionRoutes from "./transactionRoutes.js";
import billRoutes from "./billRoutes.js";
import loanRoutes from "./loanRoutes.js";
import emiRoutes from "./emiRoutes.js";
import creditCardRoutes from "./creditCardRoutes.js";
import budgetRoutes, { recurringRoutes, notificationRoutes } from "./budgetRoutes.js";
import reportRoutes from "./reportRoutes.js";
import subscriptionRoutes, { adminRoutes } from "./subscriptionRoutes.js";

import { contactRoutes, goalRoutes, insightRoutes, invoiceRoutes, ruleRoutes } from "./planningRoutes.js";

import publicRoutes from "./publicRoutes.js";
import lendingRoutes from "./lendingRoutes.js";
import pushRoutes from "./pushRoutes.js";
import { watchBalance } from "../services/balanceAlertService.js";
import { requireFeature } from "../middleware/feature.js";

const router = Router();

router.get("/health", (req, res) => res.json({ success: true, message: "OK" }));
router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/workspaces", workspaceRoutes);
router.use("/admin", adminRoutes);
router.use("/public", publicRoutes);
router.use("/push", pushRoutes);

// Everything below is scoped to the selected workspace
const scoped = [protect, requireWorkspace, watchBalance];
router.use("/accounts", scoped, accountRoutes);
router.use("/transactions", scoped, transactionRoutes);
router.use("/bills", scoped, billRoutes);
router.use("/loans", scoped, loanRoutes);
router.use("/lending", scoped, lendingRoutes);
router.use("/emi", scoped, emiRoutes);
router.use("/credit-cards", scoped, creditCardRoutes);
router.use("/budgets", scoped, budgetRoutes);
router.use("/recurring", scoped, requireFeature("recurring"), recurringRoutes);
router.use("/notifications", scoped, notificationRoutes);
router.use("/reports", scoped, reportRoutes);
router.use("/subscriptions", scoped, subscriptionRoutes);
router.use("/goals", scoped, requireFeature("goals"), goalRoutes);
router.use("/contacts", scoped, requireFeature("invoicing"), contactRoutes);
router.use("/invoices", scoped, requireFeature("invoicing"), invoiceRoutes);
router.use("/rules", scoped, requireFeature("automation"), ruleRoutes);
router.use("/insights", scoped, insightRoutes);

export default router;

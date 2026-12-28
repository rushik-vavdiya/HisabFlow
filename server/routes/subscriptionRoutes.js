import { Router } from "express";
import * as controller from "../controllers/subscriptionController.js";
import * as schema from "../validators/financeValidator.js";
import { validate, validateQuery, checkId } from "../middleware/validate.js";
import { permit, protect, requireSuperAdmin } from "../middleware/auth.js";

const router = Router();
router.get("/", controller.overview);
router.post("/change", permit("billing"), validate(schema.changePlanSchema), controller.changePlan);
router.post("/renew", permit("billing"), controller.renew);
router.post("/cancel", permit("billing"), controller.cancel);

export const adminRoutes = Router();
adminRoutes.param("id", checkId);
adminRoutes.use(protect, requireSuperAdmin);
adminRoutes.get("/stats", controller.stats);
adminRoutes.get("/users", validateQuery(schema.adminListQuery), controller.users);
adminRoutes.patch("/users/:id", validate(schema.adminUserSchema), controller.updateUser);
adminRoutes.get("/workspaces", validateQuery(schema.adminListQuery), controller.workspaces);
adminRoutes.patch("/workspaces/:id", validate(schema.adminWorkspaceSchema), controller.updateWorkspace);
adminRoutes.get("/plans", controller.plans);
adminRoutes.post("/plans", validate(schema.planSchema), controller.createPlan);
adminRoutes.patch("/plans/:id", validate(schema.updatePlanSchema), controller.updatePlan);
adminRoutes.get("/subscriptions", validateQuery(schema.adminListQuery), controller.subscriptions);
adminRoutes.patch("/subscriptions/:id", validate(schema.adminSubscriptionSchema), controller.updateSubscription);

adminRoutes.get("/messages", validateQuery(schema.adminListQuery), controller.messages);
adminRoutes.patch("/messages/:id", validate(schema.messageStatusSchema), controller.updateMessage);

export default router;

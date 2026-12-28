import { Router } from "express";
import * as controller from "../controllers/budgetController.js";
import * as schema from "../validators/financeValidator.js";
import { validate, validateQuery, checkId } from "../middleware/validate.js";
import { permit } from "../middleware/auth.js";
import { copyBudgetSchema } from "../validators/planningValidator.js";

const router = Router();
router.param("id", checkId);
router.get("/", validateQuery(schema.budgetQuery), controller.listBudgets);
router.get("/history", controller.budgetHistory);
router.post("/", permit("manage"), validate(schema.budgetSchema), controller.saveBudget);
router.post("/copy", permit("manage"), validate(copyBudgetSchema), controller.copyBudgets);
router.delete("/:id", permit("manage"), controller.deleteBudget);

export const recurringRoutes = Router();
recurringRoutes.param("id", checkId);
recurringRoutes.get("/", controller.listRecurring);
recurringRoutes.post("/", permit("manage"), validate(schema.recurringSchema), controller.createRecurring);
recurringRoutes.post("/run", permit("manage"), controller.runRecurring);
recurringRoutes.patch("/:id", permit("manage"), validate(schema.updateRecurringSchema), controller.updateRecurring);
recurringRoutes.delete("/:id", permit("manage"), controller.deleteRecurring);

export const notificationRoutes = Router();
notificationRoutes.param("id", checkId);
notificationRoutes.get("/", controller.listNotifications);
notificationRoutes.post("/read-all", controller.markAllRead);
notificationRoutes.post("/:id/read", controller.markRead);

export default router;

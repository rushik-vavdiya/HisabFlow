import { Router } from "express";
import * as loan from "../controllers/loanController.js";
import * as schema from "../validators/loanValidator.js";
import { validate, validateQuery, checkId } from "../middleware/validate.js";
import { permit } from "../middleware/auth.js";

const router = Router();
router.param("id", checkId);

router.get("/", validateQuery(schema.loanQuery), loan.list);
router.get("/overview", loan.overview);
router.post("/schedule/preview", validate(schema.schedulePreviewSchema), loan.preview);
router.post("/", permit("manage"), validate(schema.createLoanSchema), loan.create);
router.get("/:id", loan.get);
router.patch("/:id", permit("manage"), validate(schema.updateLoanSchema), loan.update);
router.get("/:id/schedule", validateQuery(schema.scheduleQuery), loan.schedule);
router.post("/:id/recalculate", permit("manage"), validate(schema.recalculateSchema), loan.recalculate);
router.post("/:id/holiday", permit("manage"), loan.holiday);
router.post("/:id/prepayments", permit("manage"), validate(schema.prepaymentSchema), loan.prepay);
router.get("/:id/closure", validateQuery(schema.closureQuery), loan.closureQuote);
router.post("/:id/closure", permit("manage"), validate(schema.closureSchema), loan.close);
router.get("/:id/history", loan.history);

export default router;

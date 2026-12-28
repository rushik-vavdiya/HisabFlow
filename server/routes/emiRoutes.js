import { Router } from "express";
import * as emi from "../controllers/emiController.js";
import * as schema from "../validators/loanValidator.js";
import { validate, validateQuery, checkId } from "../middleware/validate.js";
import { permit } from "../middleware/auth.js";

const router = Router();
router.param("id", checkId);

router.get("/", validateQuery(schema.emiQuery), emi.list);
router.get("/history", validateQuery(schema.emiQuery), emi.history);
router.get("/:id", emi.get);
router.post("/:id/payments", permit("record"), validate(schema.emiPaymentSchema), emi.pay);
router.post("/:id/partial-payments", permit("record"), validate(schema.partialPaymentSchema), emi.payPartial);
router.post("/:id/late-fee", permit("manage"), validate(schema.lateFeeSchema), emi.lateFee);

export default router;

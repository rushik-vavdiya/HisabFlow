import { Router } from "express";
import * as bill from "../controllers/billController.js";
import * as schema from "../validators/billValidator.js";
import { validate, validateQuery, checkId } from "../middleware/validate.js";
import { permit } from "../middleware/auth.js";

const router = Router();
router.param("id", checkId);

router.get("/", validateQuery(schema.billQuery), bill.list);
router.post("/", permit("record"), validate(schema.createBillSchema), bill.create);
router.get("/:id", bill.get);
router.patch("/:id", permit("manage"), validate(schema.updateBillSchema), bill.update);
router.post("/:id/cancel", permit("manage"), bill.cancel);
router.post("/:id/payments", permit("record"), validate(schema.paymentSchema), bill.pay);

export default router;

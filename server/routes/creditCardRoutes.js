import { Router } from "express";
import * as card from "../controllers/creditCardController.js";
import { cardPaymentSchema, cardChargeSchema } from "../validators/billValidator.js";
import { createAccountSchema } from "../validators/accountValidator.js";
import { validate, checkId } from "../middleware/validate.js";
import { permit } from "../middleware/auth.js";

const router = Router();
router.param("id", checkId);

router.get("/", card.list);
router.post("/", permit("manage"), (req, res, next) => { req.body = { ...req.body, type: "credit_card" }; next(); }, validate(createAccountSchema), card.create);
router.get("/:id", card.get);
router.post("/:id/payments", permit("record"), validate(cardPaymentSchema), card.pay);
router.post("/:id/charges", permit("manage"), validate(cardChargeSchema), card.charge);

export default router;

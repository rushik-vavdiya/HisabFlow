import { Router } from "express";
import * as account from "../controllers/accountController.js";
import * as schema from "../validators/accountValidator.js";
import { validate, validateQuery, checkId } from "../middleware/validate.js";
import { permit } from "../middleware/auth.js";

const router = Router();
router.param("id", checkId);

router.get("/", account.list);
router.post("/", permit("manage"), validate(schema.createAccountSchema), account.create);
router.post("/transfer", permit("record"), validate(schema.transferSchema), account.transfer);
router.get("/:id", account.get);
router.patch("/:id", permit("manage"), validate(schema.updateAccountSchema), account.update);
router.post("/:id/deposit", permit("record"), validate(schema.fundsSchema), account.deposit);
router.post("/:id/withdraw", permit("record"), validate(schema.fundsSchema), account.withdraw);
router.get("/:id/statement", validateQuery(schema.statementQuery), account.statement);
router.post("/:id/reconcile", permit("manage"), validate(schema.reconcileSchema), account.reconcile);

export default router;

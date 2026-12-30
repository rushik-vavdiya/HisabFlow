import { Router } from "express";
import * as c from "../controllers/lendingController.js";
import * as s from "../validators/lendingValidator.js";
import { validate, validateQuery, checkId } from "../middleware/validate.js";
import { permit } from "../middleware/auth.js";

const router = Router();
router.param("id", checkId);
router.param("entryId", checkId);
router.get("/", validateQuery(s.lendingQuery), c.listParties);
router.post("/", permit("record"), validate(s.partySchema), c.createParty);
router.post("/entries", permit("record"), validate(s.entrySchema), c.addEntry);
// Only the workspace owner may see or change the gateway login
router.get("/sms-settings", permit("workspace"), c.getSmsSettings);
router.put("/sms-settings", permit("workspace"), validate(s.smsSettingSchema), c.saveSmsSettings);
router.delete("/sms-settings", permit("workspace"), c.removeSmsSettings);
router.post("/sms-settings/test", permit("workspace"), validate(s.smsTestSchema), c.testSms);
router.get("/:id", c.getParty);
router.patch("/:id", permit("record"), validate(s.updatePartySchema), c.updateParty);
router.post("/:id/sms", permit("record"), c.sendSms);
router.delete("/:id", permit("manage"), c.deleteParty);
router.post("/:id/entries/:entryId/undo", permit("manage"), c.undoEntry);

export default router;

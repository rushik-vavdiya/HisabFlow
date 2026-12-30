import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import * as controller from "../controllers/pushController.js";
import * as schema from "../validators/pushValidator.js";

const router = Router();
router.use(protect);
router.get("/key", controller.publicKey);
router.post("/subscribe", validate(schema.subscribeSchema), controller.subscribe);
router.post("/unsubscribe", validate(schema.unsubscribeSchema), controller.unsubscribe);
router.post("/test", controller.sendTest);

export default router;

import { Router } from "express";
import * as report from "../controllers/reportController.js";
import { rangeQuery } from "../validators/common.js";
import { validateQuery } from "../middleware/validate.js";
import { permit } from "../middleware/auth.js";
import { requireFeature } from "../middleware/feature.js";

const router = Router();
router.get("/dashboard", validateQuery(rangeQuery), report.dashboard);
router.get("/", permit("reports"), validateQuery(rangeQuery), report.report);
router.get("/export/:format", permit("reports"), requireFeature("report_export"), validateQuery(rangeQuery), report.exportReport);

export default router;

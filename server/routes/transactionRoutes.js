import { Router } from "express";
import * as transaction from "../controllers/transactionController.js";
import * as schema from "../validators/transactionValidator.js";
import { validate, validateQuery, checkId } from "../middleware/validate.js";
import { permit } from "../middleware/auth.js";
import { requireFeature } from "../middleware/feature.js";
import { uploadFile } from "../middleware/upload.js";

const router = Router();
router.param("id", checkId);

router.get("/categories", transaction.listCategories);
router.post("/categories", permit("manage"), validate(schema.categorySchema), transaction.createCategory);
router.patch("/categories/:id", permit("manage"), validate(schema.updateCategorySchema), transaction.updateCategory);
router.delete("/categories/:id", permit("manage"), transaction.deleteCategory);

router.post("/attachments", permit("record"), uploadFile, transaction.uploadAttachment);
router.get("/attachments/:fileName", transaction.downloadAttachment);

router.get("/tags", transaction.listTags);
router.get("/export", permit("reports"), requireFeature("import_export"), validateQuery(schema.transactionQuery), transaction.exportCsv);
router.post("/import", permit("manage"), requireFeature("import_export"), validate(schema.importSchema), transaction.importRows);

router.get("/", validateQuery(schema.transactionQuery), transaction.list);
router.post("/", permit("record"), validate(schema.createTransactionSchema), transaction.create);
router.get("/:id", transaction.get);
router.put("/:id", permit("manage"), validate(schema.correctTransactionSchema), transaction.correct);
router.post("/:id/reverse", permit("manage"), validate(schema.reverseTransactionSchema), transaction.reverse);

export default router;

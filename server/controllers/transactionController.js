import path from "node:path";
import * as transactionService from "../services/transactionService.js";
import { Attachment } from "../models/Attachment.js";
import { UPLOAD_DIR } from "../middleware/upload.js";
import { apiError, getContext, handle } from "../utils/api.js";

export const list = handle("Transactions", (req) => transactionService.listTransactions(getContext(req), req.filters));
export const get = handle("Transaction", (req) => transactionService.getTransaction(getContext(req), req.params.id));
export const create = handle("Transaction recorded", (req) => transactionService.createTransaction(getContext(req), req.body), 201);
export const correct = handle("Transaction corrected", (req) => transactionService.correctTransaction(getContext(req), req.params.id, req.body));
export const reverse = handle("Transaction reversed", (req) => transactionService.reverseTransaction(getContext(req), req.params.id, req.body.reason));

export const importRows = handle("Transactions imported", (req) => transactionService.importTransactions(getContext(req), req.body), 201);
export const listTags = handle("Tags", (req) => transactionService.listTags(getContext(req)));
export const exportCsv = async (req, res, next) => {
  try {
    const csv = await transactionService.exportTransactionsCsv(getContext(req), req.filters);
    res.attachment("hisabflow-transactions.csv");
    res.type("text/csv").send(csv);
  } catch (error) {
    next(error);
  }
};

export const listCategories = handle("Categories", (req) =>
  transactionService.listCategories(getContext(req), ["income", "expense"].includes(req.query.kind) ? req.query.kind : undefined));
export const createCategory = handle("Category created", (req) => transactionService.createCategory(getContext(req), req.body), 201);
export const updateCategory = handle("Category updated", (req) => transactionService.updateCategory(getContext(req), req.params.id, req.body));
export const deleteCategory = handle("Category deleted", (req) => transactionService.deleteCategory(getContext(req), req.params.id));

// Stores an uploaded receipt or document for this workspace
export const uploadAttachment = handle("File uploaded", async (req) => {
  if (!req.file) throw apiError(400, "Choose a file to upload");
  const { filename, originalname, mimetype, size } = req.file;
  return Attachment.create({ workspace: req.workspace._id, fileName: filename, originalName: originalname.slice(0, 200), mimeType: mimetype, size, createdBy: req.user._id });
}, 201);

// Serves a file only to members of its workspace
export const downloadAttachment = async (req, res, next) => {
  try {
    const file = await Attachment.findOne({ workspace: req.workspace._id, fileName: req.params.fileName });
    if (!file) throw apiError(404, "File not found");
    res.type(file.mimeType);
    res.sendFile(path.join(UPLOAD_DIR, file.fileName));
  } catch (error) {
    next(error);
  }
};

import mongoose from "mongoose";
import { apiError } from "../utils/api.js";

const formatIssues = (error) => error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));

// Validates req.body and drops unknown fields
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const errors = formatIssues(result.error);
    return next(apiError(400, errors[0]?.message || "Invalid data", { errors }));
  }
  req.body = result.data;
  next();
};

// Validates query parameters into req.filters
export const validateQuery = (schema) => (req, res, next) => {
  const cleaned = Object.fromEntries(Object.entries(req.query).filter(([, value]) => value !== ""));
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    const errors = formatIssues(result.error);
    return next(apiError(400, errors[0]?.message || "Invalid filters", { errors }));
  }
  req.filters = result.data;
  next();
};

// Rejects malformed ids in the URL
export const checkId = (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) return next(apiError(400, "Invalid id"));
  next();
};

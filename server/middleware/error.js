import { apiError } from "../utils/api.js";
import { logger } from "../config/logger.js";
import { isProduction } from "../config/env.js";

export const notFound = (req, res, next) => next(apiError(404, `Route not found: ${req.method} ${req.originalUrl}`));

// Turns every error into the same JSON shape
export const errorHandler = (err, req, res, next) => {
  let statusCode = 500;
  let message = "Something went wrong. Please try again.";
  let code;
  let errors;

  if (err.name === "ApiError") {
    ({ statusCode, message, code, errors } = err);
  } else if (err.name === "MulterError") {
    statusCode = 400;
    message = err.code === "LIMIT_FILE_SIZE" ? "File must be smaller than 5 MB" : err.message;
  } else if (err.code === 11000) {
    statusCode = 409;
    message = "This record already exists";
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid id";
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors)[0]?.message || "Invalid data";
  } else if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON body";
  } else if (err.type === "entity.too.large") {
    statusCode = 413;
    message = "Request is too large";
  }

  if (statusCode >= 500) logger.error(err);
  if (res.headersSent) return next(err);

  res.status(statusCode).json({
    success: false,
    message,
    ...(typeof code === "string" && { code }),
    ...(Array.isArray(errors) && errors.length && { errors }),
    ...(!isProduction && statusCode >= 500 && { stack: err.stack }),
  });
};

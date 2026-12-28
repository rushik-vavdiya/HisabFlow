// Creates an expected HTTP error for the central error handler
export const apiError = (statusCode, message, { code, errors } = {}) => {
  const error = new Error(message);
  error.name = "ApiError";
  error.statusCode = statusCode;
  error.code = code;
  error.errors = errors;
  return error;
};

// Sends the standard success response
export const sendResponse = (res, statusCode, message, data = null) =>
  res.status(statusCode).json({ success: true, message, data });

// Wraps a controller body in try/catch and sends its result
export const handle = (message, work, statusCode = 200) => async (req, res, next) => {
  try {
    sendResponse(res, statusCode, message, await work(req, res));
  } catch (error) {
    next(error);
  }
};

// Builds the context every workspace-scoped service receives
export const getContext = (req) => ({
  workspaceId: req.workspace._id,
  workspace: req.workspace,
  userId: req.user._id,
  role: req.memberRole,
  idempotencyKey: req.get("idempotency-key"),
});

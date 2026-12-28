import mongoose from "mongoose";
import { Idempotency, AuditLog } from "../models/Audit.js";
import { apiError } from "./api.js";

// Runs work inside a MongoDB transaction and rolls back on any error
export const withTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

// Creates one document inside a session
export const createOne = async (Model, data, session) => {
  const [doc] = await Model.create([data], { session });
  return doc;
};

// Converts Mongoose documents into plain JSON for storage and responses
export const toPlain = (value) => JSON.parse(JSON.stringify(value));

// Runs a financial write atomically and only once per idempotency key
export const runFinancial = async (ctx, operation, work) => {
  const key = ctx.idempotencyKey;
  if (!key || key.length > 120) throw apiError(400, "Idempotency-Key header is required", { code: "IDEMPOTENCY_REQUIRED" });

  const findPrevious = async () => {
    const previous = await Idempotency.findOne({ workspace: ctx.workspaceId, key }).lean();
    if (previous && previous.operation !== operation) throw apiError(409, "Idempotency-Key was already used for another operation");
    return previous;
  };

  const previous = await findPrevious();
  if (previous) return previous.result;

  try {
    return await withTransaction(async (session) => {
      const result = toPlain(await work(session));
      await createOne(Idempotency, { workspace: ctx.workspaceId, key, operation, result }, session);
      return result;
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.key) {
      const raced = await findPrevious();
      if (raced) return raced.result;
    }
    throw error;
  }
};

// Records an audit entry for a change
export const audit = (ctx, action, entity, entityId, details = {}, session) =>
  createOne(AuditLog, { workspace: ctx.workspaceId, user: ctx.userId, action, entity, entityId, details }, session);

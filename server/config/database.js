import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "./logger.js";

// Every model returns `id` instead of `_id`
mongoose.plugin((schema) => {
  schema.set("toJSON", {
    transform: (_doc, ret) => {
      if (ret._id) ret.id = String(ret._id);
      delete ret._id;
      delete ret.__v;
      delete ret.password;
      return ret;
    },
  });
});

// Connects to MongoDB and makes sure transactions are supported
export const connectDatabase = async () => {
  await mongoose.connect(env.MONGODB_URI, { dbName: env.DB_NAME });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid") {
    throw new Error("MongoDB must run as a replica set for financial transactions. Use `npm run db` or Atlas.");
  }
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  logger.info(`MongoDB connected (${env.DB_NAME})`);
};

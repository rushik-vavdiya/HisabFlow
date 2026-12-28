import mongoose from "mongoose";
import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { connectDatabase } from "./config/database.js";
import { seedPlans } from "./services/subscriptionService.js";
import { startJobs } from "./jobs/scheduler.js";

// Connects to MongoDB, seeds plans and starts the API
const start = async () => {
  try {
    await connectDatabase();
    await seedPlans();
    const jobs = startJobs();
    const server = app.listen(env.PORT, () => logger.info(`HisabFlow API on http://localhost:${env.PORT}`));

    const shutdown = () => {
      jobs?.stop();
      server.close(async () => {
        await mongoose.connection.close();
        process.exit(0);
      });
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    logger.error(`Server failed to start: ${error.message}`);
    process.exit(1);
  }
};

start();

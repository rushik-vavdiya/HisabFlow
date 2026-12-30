import "./config/database.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import routes from "./routes/index.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { notFound, errorHandler } from "./middleware/error.js";

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
app.use(compression());
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));
app.use(pinoHttp({
  logger,
  autoLogging: { ignore: (req) => req.url === "/api/v1/health" },
  serializers: {
    req: (req) => ({ method: req.method, url: req.url }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
}));
app.use(express.json({ limit: "200kb" }));
app.use(cookieParser());

// Answers belong to one user unless a route says otherwise, so shared caches must not keep them
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "private, no-cache");
  next();
});
app.use("/api/v1", apiLimiter, routes);

app.use(notFound);
app.use(errorHandler);

export default app;

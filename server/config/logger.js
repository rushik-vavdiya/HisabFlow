import pino from "pino";
import { isTest } from "./env.js";

export const logger = pino({
  level: isTest ? "silent" : "info",
  redact: ["req.headers.authorization", "req.headers.cookie", "res.headers['set-cookie']"],
});

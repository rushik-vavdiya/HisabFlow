import "dotenv/config";
import { z } from "zod";

// Validates environment settings once at startup
const envSchema = z.object({
  APP_NAME: z.string().default("HisabFlow"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(5100),
  FRONTEND_URL: z.url().default("http://localhost:5200"),
  APP_TIMEZONE: z.string().default("Asia/Kolkata"),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  DB_NAME: z.string().default("hisabflow"),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  REFRESH_TOKEN_EXPIRES_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  COOKIE_SAME_SITE: z.enum(["strict", "lax", "none"]).default("lax"),
  MAIL_HOST: z.string().default(""),
  MAIL_PORT: z.coerce.number().int().default(587),
  MAIL_FROM_EMAIL: z.string().default(""),
  MAIL_PASSWORD: z.string().default(""),
  MAIL_LOG_ONLY: z.stringbool().default(false),
  OTP_EXPIRES_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
  PAYMENT_GATEWAY: z.enum(["sandbox", "none"]).default("none"),
  ENABLE_JOBS: z.stringbool().default(true),
  // SMS reminders through the SMSGate Android app. Leave the username empty to switch them off.
  SMS_GATEWAY_URL: z.url().default("https://api.sms-gate.app/3rdparty/v1/messages"),
  SMS_GATEWAY_USERNAME: z.string().default(""),
  SMS_GATEWAY_PASSWORD: z.string().default(""),
  SMS_OWNER_EMAIL: z.string().default(""),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment values:", z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";

if (isProduction && env.PAYMENT_GATEWAY === "sandbox") {
  console.error("PAYMENT_GATEWAY=sandbox is not allowed in production");
  process.exit(1);
}
if (isProduction && (env.MAIL_LOG_ONLY || !env.MAIL_HOST)) {
  console.error("Configure MAIL_HOST and disable MAIL_LOG_ONLY in production");
  process.exit(1);
}

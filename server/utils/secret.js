import crypto from "node:crypto";
import { env } from "../config/env.js";

// Keeps saved passwords of outside services unreadable in the database
const key = () => crypto.createHash("sha256").update(`stored-secret:${env.JWT_ACCESS_SECRET}`).digest();

export const seal = (text) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64")).join(".");
};

// Null when the value cannot be read, for example after the server secret changed
export const unseal = (sealed) => {
  try {
    const [iv, tag, data] = sealed.split(".").map((part) => Buffer.from(part, "base64"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
};

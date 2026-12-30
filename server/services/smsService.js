import { env } from "../config/env.js";

// Sends through SMSGate (sms-gate.app): an Android phone running the app sends the text from its own SIM
export const smsConfigured = () => Boolean(env.SMS_GATEWAY_USERNAME && env.SMS_GATEWAY_PASSWORD && env.SMS_OWNER_EMAIL);

// International format. A bare ten digit number is taken as an Indian mobile.
export const toSmsNumber = (phone = "") => {
  const digits = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+")) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  const local = digits.replace(/^0+/, "");
  if (local.length === 10) return `+91${local}`;
  return local.length === 12 && local.startsWith("91") ? `+${local}` : null;
};

// The id stops the gateway from sending the same message twice when a request is retried
export const sendSms = async ({ to, text, id }) => {
  const response = await fetch(env.SMS_GATEWAY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(`${env.SMS_GATEWAY_USERNAME}:${env.SMS_GATEWAY_PASSWORD}`).toString("base64")}`,
    },
    // A reminder the phone could not send within 12 hours is dropped rather than arriving late
    body: JSON.stringify({ id, textMessage: { text }, phoneNumbers: [to], ttl: 43200 }),
    signal: AbortSignal.timeout(15000),
  });
  // 409 means this id was already accepted
  if (!response.ok && response.status !== 409) throw new Error(`SMS gateway answered ${response.status}`);
};

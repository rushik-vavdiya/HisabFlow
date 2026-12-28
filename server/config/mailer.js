import nodemailer from "nodemailer";
import { env, isTest } from "./env.js";
import { logger } from "./logger.js";

const transporter = env.MAIL_HOST
  ? nodemailer.createTransport({
      host: env.MAIL_HOST,
      port: env.MAIL_PORT,
      secure: env.MAIL_PORT === 465,
      auth: { user: env.MAIL_FROM_EMAIL, pass: env.MAIL_PASSWORD },
    })
  : null;

// Test runs read the latest emails from here
export const testOutbox = [];

// Sends an email, or logs it when MAIL_LOG_ONLY is on
export const sendMail = async ({ to, subject, text, html }) => {
  if (isTest) {
    testOutbox.push({ to, subject, text });
    return;
  }
  if (env.MAIL_LOG_ONLY || !transporter) {
    logger.info(`[mail] to=${to} subject=${subject}\n${text}`);
    return;
  }
  await transporter.sendMail({ from: `"${env.APP_NAME}" <${env.MAIL_FROM_EMAIL}>`, to, subject, text, html });
};

// Escapes user text before putting it into an email
export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

// Simple branded email body
export const emailTemplate = (title, body) => `
<div style="font-family:Arial,sans-serif;background:#f5f5f4;padding:24px">
  <div style="max-width:480px;margin:auto;background:#fff;border-radius:10px;padding:28px">
    <h2 style="margin-top:0;color:#1c1917">${escapeHtml(title)}</h2>
    <div style="color:#44403c;line-height:1.6">${body}</div>
    <p style="color:#a8a29e;font-size:12px;margin-top:24px">${escapeHtml(env.APP_NAME)}</p>
  </div>
</div>`;

import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { SmsSetting } from "../models/SmsSetting.js";
import { User } from "../models/User.js";
import { apiError } from "../utils/api.js";
import { audit } from "../utils/db.js";
import { seal, unseal } from "../utils/secret.js";
import { sendSms, toSmsNumber } from "./smsService.js";

// Who sends this workspace's texts: its own saved gateway, or the server's gateway for that one account
export const senderFor = async (workspace) => {
  const [owner, saved] = await Promise.all([
    User.findById(workspace.owner).select("name email isActive isEmailVerified"),
    SmsSetting.findOne({ workspace: workspace._id }).lean(),
  ]);
  if (!owner?.isActive || !owner.isEmailVerified) return null;

  const password = saved && unseal(saved.password);
  if (password) return { name: owner.name, source: "saved", credentials: { username: saved.username, password } };

  const { SMS_GATEWAY_USERNAME: username, SMS_GATEWAY_PASSWORD: serverPassword, SMS_OWNER_EMAIL } = env;
  if (username && serverPassword && owner.email === SMS_OWNER_EMAIL.toLowerCase()) {
    return { name: owner.name, source: "server", credentials: { username, password: serverPassword } };
  }
  return null;
};

export const smsAvailable = async (workspace) => Boolean(await senderFor(workspace));

// The password is never sent back
export const getSettings = async (ctx) => {
  const sender = await senderFor(ctx.workspace);
  return { configured: Boolean(sender), source: sender?.source || null, username: sender?.source === "saved" ? sender.credentials.username : "" };
};

export const saveSettings = async (ctx, { username, password }) => {
  await SmsSetting.findOneAndUpdate(
    { workspace: ctx.workspaceId },
    { username, password: seal(password) },
    { upsert: true, runValidators: true }
  );
  await audit(ctx, "sms.settings_saved", "Workspace", ctx.workspaceId);
  return getSettings(ctx);
};

export const removeSettings = async (ctx) => {
  await SmsSetting.deleteOne({ workspace: ctx.workspaceId });
  await audit(ctx, "sms.settings_removed", "Workspace", ctx.workspaceId);
  return getSettings(ctx);
};

export const sendTest = async (ctx, { phone }) => {
  const sender = await senderFor(ctx.workspace);
  if (!sender) throw apiError(400, "Save your gateway login first");
  const to = toSmsNumber(phone);
  if (!to) throw apiError(400, "Enter a valid mobile number");
  try {
    await sendSms(sender.credentials, { to, text: `Test message from ${sender.name}. SMS reminders are working.`, id: `test-${Date.now()}` });
  } catch (error) {
    logger.warn(`Test SMS failed: ${error.message}`);
    throw apiError(502, "The gateway did not accept it. Check the username, password and the app on your phone.");
  }
  return { sent: true };
};

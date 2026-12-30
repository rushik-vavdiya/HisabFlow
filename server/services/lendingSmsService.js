import dayjs from "dayjs";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { Party } from "../models/Lending.js";
import { User } from "../models/User.js";
import { Workspace } from "../models/Workspace.js";
import { apiError } from "../utils/api.js";
import { audit } from "../utils/db.js";
import { dayKey, today } from "../utils/dates.js";
import { sendSms, smsConfigured, toSmsNumber } from "./smsService.js";

// Texts cost the gateway owner's SIM, so only that person's workspaces may send them
const senderFor = async (workspace) => {
  if (!smsConfigured()) return null;
  const owner = await User.findById(workspace.owner).select("name email isActive isEmailVerified");
  return owner?.isActive && owner.isEmailVerified && owner.email === env.SMS_OWNER_EMAIL.toLowerCase() ? owner : null;
};

export const smsAvailable = async (workspace) => Boolean(await senderFor(workspace));

// Plain wording with no product name. "Rs" keeps it within one ordinary SMS.
export const smsText = (party, senderName) => {
  const amount = (party.balance / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const due = party.dueDate ? ` (due ${dayjs.utc(party.dueDate).format("DD MMM YYYY")})` : "";
  return `Hi ${party.name}, this is a reminder from ${senderName}: Rs ${amount} is pending${due}. Thank you.`;
};

const deliver = async (party, sender, id) => {
  await sendSms({ to: toSmsNumber(party.phone), text: smsText(party, sender.name), id });
  await Party.updateOne({ _id: party._id }, { $set: { smsSentAt: new Date() }, $unset: { smsError: "" } }, { timestamps: false });
};

const hourNow = () => Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: env.APP_TIMEZONE }).format(new Date()));

// Texts everyone whose date has arrived, once per date, during waking hours
export const sendDueSms = async ({ hour = hourNow() } = {}) => {
  if (!smsConfigured() || hour < 9 || hour >= 20) return;
  const parties = await Party.find({ smsReminder: true, balance: { $gt: 0 }, dueDate: { $lte: today() } }).select("-entries");
  for (const party of parties) {
    if (party.smsSentFor?.getTime() === party.dueDate.getTime() || !toSmsNumber(party.phone)) continue;
    const workspace = await Workspace.findOne({ _id: party.workspace, isActive: true });
    const sender = workspace && (await senderFor(workspace));
    if (!sender) continue;
    // Claim this date first, so two runs cannot both send
    const claimed = await Party.updateOne({ _id: party._id, smsSentFor: { $ne: party.dueDate } }, { $set: { smsSentFor: party.dueDate } }, { timestamps: false });
    if (!claimed.modifiedCount) continue;
    try {
      await deliver(party, sender, `due-${party._id}-${dayKey(party.dueDate).replaceAll("-", "")}`);
    } catch (error) {
      logger.warn(`SMS reminder failed for ${party._id}: ${error.message}`);
      // Released so the next run tries again
      await Party.updateOne({ _id: party._id }, { $unset: { smsSentFor: "" }, $set: { smsError: "The last SMS could not be sent" } }, { timestamps: false });
    }
  }
};

export const sendSmsNow = async (ctx, id) => {
  const party = await Party.findOne({ _id: id, workspace: ctx.workspaceId }).select("-entries");
  if (!party) throw apiError(404, "Person not found");
  const sender = await senderFor(ctx.workspace);
  if (!sender) throw apiError(403, "SMS is not set up for this workspace");
  if (party.balance <= 0) throw apiError(400, "They do not owe you anything");
  if (!toSmsNumber(party.phone)) throw apiError(400, "Add a valid mobile number first");
  if (party.smsSentAt && Date.now() - party.smsSentAt.getTime() < 60 * 60 * 1000) throw apiError(429, "An SMS was sent within the last hour");
  try {
    await deliver(party, sender, `now-${party._id}-${Math.floor(Date.now() / 3600000)}`);
  } catch (error) {
    logger.warn(`SMS failed for ${party._id}: ${error.message}`);
    throw apiError(502, "Could not reach the SMS gateway. Check that the app on your phone is running.");
  }
  await audit(ctx, "lending.sms_sent", "Party", party._id);
  return { id };
};

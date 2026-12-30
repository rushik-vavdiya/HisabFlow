import { Notification } from "../models/Notification.js";
import { Workspace } from "../models/Workspace.js";
import { sendMail, emailTemplate, escapeHtml } from "../config/mailer.js";
import { logger } from "../config/logger.js";
import { apiError } from "../utils/api.js";
import { pushToWorkspace } from "./pushService.js";

const emailOwner = async (workspaceId, title, message) => {
  const workspace = await Workspace.findById(workspaceId).populate("owner", "email emailNotifications isActive");
  const owner = workspace?.owner;
  if (owner?.isActive && owner.emailNotifications) {
    await sendMail({ to: owner.email, subject: title, text: message, html: emailTemplate(title, `<p>${escapeHtml(message)}</p>`) });
  }
};

// Creates a notification once per dedupeKey, pushes it to members' devices and emails the workspace owner
export const notify = async (workspaceId, { type, title, message, link, dedupeKey, email = false }) => {
  try {
    const notification = await Notification.create({ workspace: workspaceId, type, title, message, link, dedupeKey });
    // Mail servers can take seconds, so a save that raised this does not wait for the email
    if (email) emailOwner(workspaceId, title, message).catch((error) => logger.warn(`Notification email failed: ${error.message}`));
    pushToWorkspace(workspaceId, { title, body: message, url: link, tag: String(notification._id) })
      .catch((error) => logger.warn(`Notification push failed: ${error.message}`));
    return notification;
  } catch (error) {
    if (error.code === 11000) return null;
    logger.warn(`Notification failed: ${error.message}`);
    return null;
  }
};

export const listNotifications = async (ctx) => {
  const [items, unread] = await Promise.all([
    Notification.find({ workspace: ctx.workspaceId }).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ workspace: ctx.workspaceId, isRead: false }),
  ]);
  return { items, unread };
};

export const markRead = async (ctx, id) => {
  const notification = await Notification.findOneAndUpdate({ _id: id, workspace: ctx.workspaceId }, { isRead: true }, { returnDocument: "after" });
  if (!notification) throw apiError(404, "Notification not found");
  return notification;
};

export const markAllRead = async (ctx) => {
  await Notification.updateMany({ workspace: ctx.workspaceId, isRead: false }, { isRead: true });
  return { unread: 0 };
};

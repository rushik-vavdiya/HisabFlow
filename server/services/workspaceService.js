import { checkBalance } from "./balanceAlertService.js";
import { Workspace } from "../models/Workspace.js";
import { Category } from "../models/Transaction.js";
import { User } from "../models/User.js";
import { AuditLog } from "../models/Audit.js";
import { DEFAULT_CATEGORIES } from "../config/constants.js";
import { WORKSPACE_ROLES, permissionsFor } from "../config/roles.js";
import { env } from "../config/env.js";
import { sendMail, emailTemplate, escapeHtml } from "../config/mailer.js";
import { apiError } from "../utils/api.js";
import { audit, createOne, withTransaction } from "../utils/db.js";
import { hashToken, randomToken } from "./tokenService.js";
import { createFreeSubscription, enforceLimit } from "./subscriptionService.js";

const INVITE_DAYS = 7;

// Shape returned to the client for one workspace
export const presentWorkspace = (workspace, userId) => {
  const role = workspace.members.find((member) => String(member.user._id || member.user) === String(userId))?.role;
  return {
    id: String(workspace._id),
    name: workspace.name,
    type: workspace.type,
    currency: workspace.currency,
    reminderDays: workspace.reminderDays,
    balanceAlertStep: workspace.balanceAlertStep,
    isActive: workspace.isActive,
    role,
    permissions: permissionsFor(role),
  };
};

// Creates a workspace with its owner, default categories and Free plan
export const createWorkspace = (user, { name, type = "personal" }) =>
  withTransaction(async (session) => {
    const workspace = await createOne(Workspace, {
      name,
      type,
      owner: user._id,
      members: [{ user: user._id, role: WORKSPACE_ROLES.OWNER }],
    }, session);
    const categories = Object.entries(DEFAULT_CATEGORIES).flatMap(([kind, names]) =>
      names.map((categoryName) => ({ workspace: workspace._id, kind, name: categoryName, isDefault: true }))
    );
    await Category.insertMany(categories, { session });
    await createFreeSubscription(workspace._id, session);
    return presentWorkspace(workspace, user._id);
  });

export const listWorkspaces = async (userId) => {
  const workspaces = await Workspace.find({ "members.user": userId }).sort({ createdAt: 1 });
  return workspaces.map((workspace) => presentWorkspace(workspace, userId));
};

export const ensureDefaultWorkspace = async (user) => {
  if (await Workspace.exists({ "members.user": user._id })) return;
  await createWorkspace(user, { name: `${user.name.split(" ")[0]}'s Workspace` });
};

export const updateWorkspace = async (ctx, data) => {
  Object.assign(ctx.workspace, data);
  // A new step is measured from the balance as it is now
  if (data.balanceAlertStep !== undefined) ctx.workspace.balanceAlertMark = undefined;
  await ctx.workspace.save();
  if (data.balanceAlertStep !== undefined) await checkBalance(ctx.workspaceId);
  await audit(ctx, "workspace.updated", "Workspace", ctx.workspaceId, data);
  return presentWorkspace(ctx.workspace, ctx.userId);
};

export const getTeam = async (ctx) => {
  const workspace = await Workspace.findById(ctx.workspaceId).populate("members.user", "name email");
  return {
    members: workspace.members.map((member) => ({ id: String(member.user._id), name: member.user.name, email: member.user.email, role: member.role, joinedAt: member.joinedAt })),
    invitations: workspace.invitations
      .filter((invite) => invite.expiresAt > new Date())
      .map((invite) => ({ id: String(invite._id), email: invite.email, role: invite.role, expiresAt: invite.expiresAt })),
  };
};

// Managers cannot hand out owner or manager roles
const assertCanAssign = (ctx, role) => {
  if (role === WORKSPACE_ROLES.OWNER) throw apiError(400, "A workspace has one owner");
  if (ctx.role === WORKSPACE_ROLES.MANAGER && role === WORKSPACE_ROLES.MANAGER) throw apiError(403, "Only the owner can assign managers");
};

export const inviteMember = async (ctx, { email, role }) => {
  assertCanAssign(ctx, role);
  const workspace = ctx.workspace;
  const existing = await User.findOne({ email });
  if (existing && workspace.members.some((member) => member.user.equals(existing._id))) throw apiError(409, "This user is already a member");

  workspace.invitations = workspace.invitations.filter((invite) => invite.email !== email && invite.expiresAt > new Date());
  await workspace.save();
  await enforceLimit(ctx.workspaceId, "members");

  const token = randomToken(24);
  workspace.invitations.push({ email, role, tokenHash: hashToken(token), invitedBy: ctx.userId, expiresAt: new Date(Date.now() + INVITE_DAYS * 864e5) });
  await workspace.save();

  const link = `${env.FRONTEND_URL}/invite/${token}`;
  await sendMail({
    to: email,
    subject: `Join ${workspace.name} on ${env.APP_NAME}`,
    text: `You have been invited to ${workspace.name} as ${role}. Accept: ${link}`,
    html: emailTemplate("Workspace invitation", `<p>You are invited to <b>${escapeHtml(workspace.name)}</b> as ${role}.</p><p><a href="${link}">Accept invitation</a></p>`),
  });
  await audit(ctx, "member.invited", "Workspace", ctx.workspaceId, { email, role });
  return getTeam(ctx);
};

export const cancelInvitation = async (ctx, invitationId) => {
  ctx.workspace.invitations = ctx.workspace.invitations.filter((invite) => String(invite._id) !== invitationId);
  await ctx.workspace.save();
  return getTeam(ctx);
};

// Accepts an invitation for the logged-in user with the matching email
export const acceptInvitation = async (user, token) => {
  const tokenHash = hashToken(token);
  const workspace = await Workspace.findOne({ "invitations.tokenHash": tokenHash });
  const invite = workspace?.invitations.find((item) => item.tokenHash === tokenHash);
  if (!invite || invite.expiresAt < new Date()) throw apiError(400, "This invitation is invalid or expired");
  if (invite.email !== user.email) throw apiError(403, `This invitation was sent to ${invite.email}`);

  if (!workspace.members.some((member) => member.user.equals(user._id))) {
    workspace.members.push({ user: user._id, role: invite.role });
  }
  workspace.invitations = workspace.invitations.filter((item) => item.tokenHash !== tokenHash);
  await workspace.save();
  return presentWorkspace(workspace, user._id);
};

const findEditableMember = (ctx, memberId) => {
  const member = ctx.workspace.members.find((item) => String(item.user) === memberId);
  if (!member) throw apiError(404, "Member not found");
  if (member.role === WORKSPACE_ROLES.OWNER) throw apiError(400, "The owner cannot be changed");
  if (String(member.user) === String(ctx.userId)) throw apiError(400, "You cannot change your own membership here");
  if (ctx.role === WORKSPACE_ROLES.MANAGER && member.role === WORKSPACE_ROLES.MANAGER) throw apiError(403, "Only the owner can change managers");
  return member;
};

export const updateMemberRole = async (ctx, memberId, role) => {
  assertCanAssign(ctx, role);
  findEditableMember(ctx, memberId).role = role;
  await ctx.workspace.save();
  await audit(ctx, "member.role_changed", "User", memberId, { role });
  return getTeam(ctx);
};

export const removeMember = async (ctx, memberId) => {
  findEditableMember(ctx, memberId);
  ctx.workspace.members = ctx.workspace.members.filter((member) => String(member.user) !== memberId);
  await ctx.workspace.save();
  await audit(ctx, "member.removed", "User", memberId);
  return getTeam(ctx);
};

export const listAudit = (ctx) => AuditLog.find({ workspace: ctx.workspaceId }).populate("user", "name").sort({ createdAt: -1 }).limit(100);

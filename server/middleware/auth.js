import mongoose from "mongoose";
import { apiError } from "../utils/api.js";
import { verifyAccessToken } from "../services/tokenService.js";
import { User } from "../models/User.js";
import { Session } from "../models/Session.js";
import { Workspace } from "../models/Workspace.js";
import { can, PLATFORM_ROLES } from "../config/roles.js";

// Requires a valid access token from an active session
export const protect = async (req, res, next) => {
  try {
    const header = req.get("authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) throw apiError(401, "Please log in", { code: "NO_TOKEN" });

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (error) {
      const expired = error.name === "TokenExpiredError";
      throw apiError(401, expired ? "Token expired" : "Invalid token", { code: expired ? "TOKEN_EXPIRED" : "INVALID_TOKEN" });
    }

    // The workspace is looked up at the same time, which saves a database round trip on every request
    const workspaceId = req.get("x-workspace-id");
    const [user, session, workspace] = await Promise.all([
      User.findById(payload.sub).select("name email phone role isEmailVerified isActive emailNotifications lastLoginAt createdAt updatedAt"),
      Session.exists({ _id: payload.sid, user: payload.sub, expiresAt: { $gt: new Date() } }),
      workspaceId && mongoose.isValidObjectId(workspaceId) ? Workspace.findOne({ _id: workspaceId, "members.user": payload.sub }) : null,
    ]);
    if (!user || !user.isActive || !session) throw apiError(401, "Please log in again", { code: "INVALID_TOKEN" });

    req.user = user;
    req.memberWorkspace = workspace;
    req.sessionId = payload.sid;
    next();
  } catch (error) {
    next(error);
  }
};

// Checks membership of the workspace named in X-Workspace-Id. Runs after protect, which loads it.
export const requireWorkspace = (req, res, next) => {
  try {
    const workspaceId = req.get("x-workspace-id");
    if (!workspaceId || !mongoose.isValidObjectId(workspaceId)) throw apiError(400, "Select a workspace", { code: "NO_WORKSPACE" });

    const workspace = req.memberWorkspace;
    if (!workspace) throw apiError(403, "You are not a member of this workspace", { code: "FORBIDDEN" });
    if (!workspace.isActive) throw apiError(403, "This workspace is suspended", { code: "WORKSPACE_SUSPENDED" });

    req.workspace = workspace;
    req.memberRole = workspace.members.find((member) => member.user.equals(req.user._id)).role;
    next();
  } catch (error) {
    next(error);
  }
};

// Requires a workspace permission
export const permit = (permission) => (req, res, next) => {
  if (!can(req.memberRole, permission)) return next(apiError(403, "You do not have permission to do this", { code: "FORBIDDEN" }));
  next();
};

export const requireSuperAdmin = (req, res, next) => {
  if (req.user.role !== PLATFORM_ROLES.SUPER_ADMIN) return next(apiError(403, "Super admin access required", { code: "FORBIDDEN" }));
  next();
};

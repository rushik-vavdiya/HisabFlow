import * as workspaceService from "../services/workspaceService.js";
import { getContext, handle } from "../utils/api.js";

export const list = handle("Workspaces", (req) => workspaceService.listWorkspaces(req.user._id));
export const create = handle("Workspace created", (req) => workspaceService.createWorkspace(req.user, req.body), 201);
export const accept = handle("Invitation accepted", (req) => workspaceService.acceptInvitation(req.user, req.body.token));
export const current = handle("Workspace", (req) => workspaceService.presentWorkspace(req.workspace, req.user._id));
export const update = handle("Workspace updated", (req) => workspaceService.updateWorkspace(getContext(req), req.body));
export const team = handle("Team", (req) => workspaceService.getTeam(getContext(req)));
export const invite = handle("Invitation sent", (req) => workspaceService.inviteMember(getContext(req), req.body), 201);
export const cancelInvite = handle("Invitation cancelled", (req) => workspaceService.cancelInvitation(getContext(req), req.params.id));
export const updateMember = handle("Member updated", (req) => workspaceService.updateMemberRole(getContext(req), req.params.id, req.body.role));
export const removeMember = handle("Member removed", (req) => workspaceService.removeMember(getContext(req), req.params.id));
export const auditLog = handle("Audit log", (req) => workspaceService.listAudit(getContext(req)));

import { Router } from "express";
import * as workspace from "../controllers/workspaceController.js";
import * as schema from "../validators/workspaceValidator.js";
import { validate, checkId } from "../middleware/validate.js";
import { protect, requireWorkspace, permit } from "../middleware/auth.js";
import { requireFeature } from "../middleware/feature.js";

const router = Router();
router.param("id", checkId);
router.use(protect);

router.get("/", workspace.list);
router.post("/", validate(schema.createWorkspaceSchema), workspace.create);
router.post("/invitations/accept", validate(schema.acceptInviteSchema), workspace.accept);

router.use("/current", requireWorkspace);
router.get("/current", workspace.current);
router.patch("/current", permit("workspace"), validate(schema.updateWorkspaceSchema), workspace.update);
router.get("/current/team", workspace.team);
router.post("/current/invitations", permit("team"), validate(schema.inviteSchema), workspace.invite);
router.delete("/current/invitations/:id", permit("team"), workspace.cancelInvite);
router.patch("/current/members/:id", permit("team"), validate(schema.memberRoleSchema), workspace.updateMember);
router.delete("/current/members/:id", permit("team"), workspace.removeMember);
router.get("/current/audit", permit("manage"), requireFeature("audit_log"), workspace.auditLog);

export default router;

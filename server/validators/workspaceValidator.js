import { z } from "zod";
import { emailField } from "./authValidator.js";
import { requiredText, nonNegativeAmount } from "./common.js";

const assignableRole = z.enum(["manager", "accountant", "staff"]);

export const createWorkspaceSchema = z.object({ name: requiredText("Workspace name", 80), type: z.enum(["personal", "business"]).default("personal") });
export const updateWorkspaceSchema = z.object({
  name: requiredText("Workspace name", 80).optional(),
  type: z.enum(["personal", "business"]).optional(),
  reminderDays: z.coerce.number().int().min(0).max(30).optional(),
  balanceAlertStep: nonNegativeAmount.optional(),
});
export const inviteSchema = z.object({ email: emailField, role: assignableRole });
export const memberRoleSchema = z.object({ role: assignableRole });
export const acceptInviteSchema = z.object({ token: z.string().min(10).max(200) });

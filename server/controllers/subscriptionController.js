import * as subscriptionService from "../services/subscriptionService.js";
import * as adminService from "../services/adminService.js";
import { getContext, handle } from "../utils/api.js";

export const overview = handle("Subscription", (req) => subscriptionService.getSubscriptionOverview(getContext(req)));
export const changePlan = handle("Plan updated", (req) => subscriptionService.changePlan(getContext(req), req.body.planCode, req.body.billingCycle));
export const renew = handle("Subscription renewed", (req) => subscriptionService.renewSubscription(getContext(req)));
export const cancel = handle("Subscription cancelled", (req) => subscriptionService.cancelSubscription(getContext(req)));

export const stats = handle("Platform stats", () => adminService.getStats());
export const users = handle("Users", (req) => adminService.listUsers(req.filters));
export const updateUser = handle("User updated", (req) => adminService.updateUser(req.user._id, req.params.id, req.body));
export const workspaces = handle("Workspaces", (req) => adminService.listWorkspaces(req.filters));
export const updateWorkspace = handle("Workspace updated", (req) => adminService.setWorkspaceStatus(req.params.id, req.body.isActive));
export const plans = handle("Plans", () => adminService.listPlans());
export const createPlan = handle("Plan created", (req) => adminService.createPlan(req.body), 201);
export const updatePlan = handle("Plan updated", (req) => adminService.updatePlan(req.params.id, req.body));
export const subscriptions = handle("Subscriptions", (req) => adminService.listSubscriptions(req.filters));
export const messages = handle("Messages", (req) => adminService.listMessages(req.filters));
export const updateMessage = handle("Message updated", (req) => adminService.updateMessage(req.params.id, req.body.isResolved));
export const updateSubscription = handle("Subscription updated", (req) => adminService.updateSubscription(req.params.id, req.body));

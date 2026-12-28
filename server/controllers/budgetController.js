import * as budgetService from "../services/budgetService.js";
import * as recurringService from "../services/recurringService.js";
import * as notificationService from "../services/notificationService.js";
import { getContext, handle } from "../utils/api.js";

export const listBudgets = handle("Budgets", (req) => budgetService.listBudgets(getContext(req), req.filters.month));
export const budgetHistory = handle("Budget history", (req) => budgetService.budgetHistory(getContext(req)));
export const saveBudget = handle("Budget saved", (req) => budgetService.saveBudget(getContext(req), req.body));
export const copyBudgets = handle("Budgets copied", (req) => budgetService.copyPreviousBudgets(getContext(req), req.body.month));
export const deleteBudget = handle("Budget deleted", (req) => budgetService.deleteBudget(getContext(req), req.params.id));

export const listRecurring = handle("Recurring rules", (req) => recurringService.listRecurring(getContext(req)));
export const createRecurring = handle("Recurring rule created", (req) => recurringService.createRecurring(getContext(req), req.body), 201);
export const updateRecurring = handle("Recurring rule updated", (req) => recurringService.updateRecurring(getContext(req), req.params.id, req.body));
export const deleteRecurring = handle("Recurring rule deleted", (req) => recurringService.deleteRecurring(getContext(req), req.params.id));
export const runRecurring = handle("Due recurring items processed", (req) => recurringService.runDueRecurring({ workspace: req.workspace._id }));

export const listNotifications = handle("Notifications", (req) => notificationService.listNotifications(getContext(req)));
export const markRead = handle("Marked as read", (req) => notificationService.markRead(getContext(req), req.params.id));
export const markAllRead = handle("All marked as read", (req) => notificationService.markAllRead(getContext(req)));

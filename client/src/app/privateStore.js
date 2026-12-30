import { injectReducers } from "./store.js";
import users from "../features/users/userSlice.js";
import workspace from "../features/workspace/workspaceSlice.js";
import dashboard from "../features/dashboard/dashboardSlice.js";
import transactions from "../features/transactions/transactionSlice.js";
import accounts from "../features/accounts/accountSlice.js";
import bills from "../features/bills/billSlice.js";
import loans from "../features/loans/loanSlice.js";
import emi from "../features/emi/emiSlice.js";
import budgets from "../features/budgets/budgetSlice.js";
import notifications from "../features/notifications/notificationSlice.js";
import subscriptions from "../features/subscriptions/subscriptionSlice.js";
import planning from "../features/planning/planningSlice.js";
import lending from "../features/lending/lendingSlice.js";

// State that only logged-in pages use, added when their code loads
injectReducers({ users, workspace, dashboard, transactions, accounts, bills, loans, emi, budgets, notifications, subscriptions, planning, lending });

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import auth, { clearUser, logout, setUser } from "../features/auth/authSlice.js";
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
import { setAuthHandlers } from "../services/api.js";

const appReducer = combineReducers({ auth, users, workspace, dashboard, transactions, accounts, bills, loans, emi, budgets, notifications, subscriptions, planning });

// Drops cached data on logout or workspace switch
const rootReducer = (state, action) => {
  if (action.type === logout.fulfilled.type || action.type === clearUser.type) state = { auth: state.auth };
  if (action.type === "workspace/selectWorkspace") state = { auth: state.auth, workspace: state.workspace, users: state.users };
  return appReducer(state, action);
};

export const store = configureStore({ reducer: rootReducer });

setAuthHandlers({
  sessionEnd: () => store.dispatch(clearUser()),
  userChange: (user) => store.dispatch(setUser(user)),
});

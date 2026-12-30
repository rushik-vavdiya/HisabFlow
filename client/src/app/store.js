import { combineReducers, configureStore } from "@reduxjs/toolkit";
import auth, { clearUser, logout, setUser } from "../features/auth/authSlice.js";
import { setAuthHandlers } from "../services/api.js";

let reducers = { auth };
let appReducer = combineReducers(reducers);

// Drops cached data on logout or workspace switch
const rootReducer = (state, action) => {
  if (action.type === logout.fulfilled.type || action.type === clearUser.type) state = { auth: state.auth };
  if (action.type === "workspace/selectWorkspace") state = { auth: state.auth, workspace: state.workspace, users: state.users };
  return appReducer(state, action);
};

export const store = configureStore({ reducer: rootReducer });

// Adds the slices of code that loads later
export const injectReducers = (extra) => {
  reducers = { ...reducers, ...extra };
  appReducer = combineReducers(reducers);
  store.dispatch({ type: "app/reducersInjected" });
};

setAuthHandlers({
  sessionEnd: () => store.dispatch(clearUser()),
  userChange: (user) => store.dispatch(setUser(user)),
});

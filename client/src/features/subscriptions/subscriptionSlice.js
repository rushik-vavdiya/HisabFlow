import { createResourceSlice } from "../../app/resourceSlice.js";
import { get, patch, post, readBootJson } from "../../services/api.js";

export const subscriptionApi = {
  change: (planCode, billingCycle = "monthly") => post("/subscriptions/change", { planCode, billingCycle }),
  renew: () => post("/subscriptions/renew"),
  cancel: () => post("/subscriptions/cancel"),
};

export const adminApi = {
  stats: () => get("/admin/stats"),
  users: (params) => get("/admin/users", params),
  updateUser: (id, body) => patch(`/admin/users/${id}`, body),
  workspaces: (params) => get("/admin/workspaces", params),
  updateWorkspace: (id, isActive) => patch(`/admin/workspaces/${id}`, { isActive }),
  plans: () => get("/admin/plans"),
  createPlan: (body) => post("/admin/plans", body),
  updatePlan: (id, body) => patch(`/admin/plans/${id}`, body),
  subscriptions: (params) => get("/admin/subscriptions", params),
  updateSubscription: (id, body) => patch(`/admin/subscriptions/${id}`, body),
  messages: (params) => get("/admin/messages", params),
  updateMessage: (id, isResolved) => patch(`/admin/messages/${id}`, { isResolved }),
};

export const publicApi = {
  plans: async () => {
    try {
      return (await readBootJson("plans")) ?? get("/public/plans");
    } catch {
      return get("/public/plans");
    }
  },
  contact: (body) => post("/public/contact", body),
};

const { reducer, thunks } = createResourceSlice("subscriptions", {
  overview: { request: () => get("/subscriptions") },
});

export const fetchSubscription = thunks.overview;
export default reducer;

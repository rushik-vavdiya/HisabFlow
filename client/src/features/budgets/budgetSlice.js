import { createResourceSlice } from "../../app/resourceSlice.js";
import { del, get, post } from "../../services/api.js";

export const budgetApi = {
  save: (body) => post("/budgets", body),
  remove: (id) => del(`/budgets/${id}`),
  copy: (month) => post("/budgets/copy", { month }),
};

const { reducer, thunks } = createResourceSlice("budgets", {
  current: { request: (month) => get("/budgets", { month }), initial: { items: [] } },
  history: { request: () => get("/budgets/history"), initial: [] },
});

export const fetchBudgets = thunks.current;
export const fetchBudgetHistory = thunks.history;
export default reducer;

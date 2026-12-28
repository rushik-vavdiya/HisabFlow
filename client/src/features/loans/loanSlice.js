import { createResourceSlice } from "../../app/resourceSlice.js";
import { get, patch, post } from "../../services/api.js";

export const loanApi = {
  get: (id) => get(`/loans/${id}`),
  preview: (body) => post("/loans/schedule/preview", body),
  create: (body) => post("/loans", body),
  update: (id, body) => patch(`/loans/${id}`, body),
  schedule: (id, version) => get(`/loans/${id}/schedule`, version ? { version } : {}),
  history: (id) => get(`/loans/${id}/history`),
  recalculate: (id, body) => post(`/loans/${id}/recalculate`, body),
  holiday: (id) => post(`/loans/${id}/holiday`),
  prepay: (id, body) => post(`/loans/${id}/prepayments`, body),
  closureQuote: (id, date) => get(`/loans/${id}/closure`, { date }),
  close: (id, body) => post(`/loans/${id}/closure`, body),
};

const { reducer, thunks } = createResourceSlice("loans", {
  list: { request: (params) => get("/loans", params), initial: [] },
  overview: { request: () => get("/loans/overview") },
});

export const fetchLoans = thunks.list;
export const fetchLoanOverview = thunks.overview;
export default reducer;

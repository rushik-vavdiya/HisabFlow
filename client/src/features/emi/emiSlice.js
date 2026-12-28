import { createResourceSlice } from "../../app/resourceSlice.js";
import { get, post } from "../../services/api.js";

export const emiApi = {
  get: (id) => get(`/emi/${id}`),
  pay: (id, body) => post(`/emi/${id}/payments`, body),
  payPartial: (id, body) => post(`/emi/${id}/partial-payments`, body),
  lateFee: (id, amount) => post(`/emi/${id}/late-fee`, { amount }),
};

const empty = { items: [], page: 1, pages: 1, total: 0, counts: {} };
const { reducer, thunks } = createResourceSlice("emi", {
  list: { request: (params) => get("/emi", params), initial: empty },
  history: { request: (params) => get("/emi/history", params), initial: empty },
});

export const fetchEmis = thunks.list;
export const fetchEmiHistory = thunks.history;
export default reducer;

import { createResourceSlice } from "../../app/resourceSlice.js";
import { get, patch, post } from "../../services/api.js";

export const accountApi = {
  create: (body) => post("/accounts", body),
  update: (id, body) => patch(`/accounts/${id}`, body),
  deposit: (id, body) => post(`/accounts/${id}/deposit`, body),
  withdraw: (id, body) => post(`/accounts/${id}/withdraw`, body),
  transfer: (body) => post("/accounts/transfer", body),
  reconcile: (id, body) => post(`/accounts/${id}/reconcile`, body),
  statement: (id, params) => get(`/accounts/${id}/statement`, params),
  createCard: (body) => post("/credit-cards", body),
  getCard: (id) => get(`/credit-cards/${id}`),
  payCard: (id, body) => post(`/credit-cards/${id}/payments`, body),
  chargeCard: (id, body) => post(`/credit-cards/${id}/charges`, body),
};

const { reducer, thunks } = createResourceSlice("accounts", {
  list: { request: () => get("/accounts"), initial: { items: [], totals: {} } },
  cards: { request: () => get("/credit-cards"), initial: [] },
});

export const fetchAccounts = thunks.list;
export const fetchCards = thunks.cards;
export default reducer;

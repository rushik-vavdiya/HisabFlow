import { createResourceSlice } from "../../app/resourceSlice.js";
import { get, patch, post } from "../../services/api.js";

export const billApi = {
  get: (id) => get(`/bills/${id}`),
  create: (body) => post("/bills", body),
  update: (id, body) => patch(`/bills/${id}`, body),
  cancel: (id) => post(`/bills/${id}/cancel`),
  pay: (id, body) => post(`/bills/${id}/payments`, body),
};

const { reducer, thunks } = createResourceSlice("bills", {
  list: { request: (params) => get("/bills", params), initial: { items: [], page: 1, pages: 1, total: 0 } },
});

export const fetchBills = thunks.list;
export default reducer;

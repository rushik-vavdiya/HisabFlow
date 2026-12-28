import { createResourceSlice } from "../../app/resourceSlice.js";
import { del, download, get, patch, post, put } from "../../services/api.js";

export const transactionApi = {
  get: (id) => get(`/transactions/${id}`),
  create: (body) => post("/transactions", body),
  correct: (id, body) => put(`/transactions/${id}`, body),
  reverse: (id, reason) => post(`/transactions/${id}/reverse`, { reason }),
  importRows: (body) => post("/transactions/import", body),
  exportCsv: (params) => download("/transactions/export", "hisabflow-transactions.csv", params),
  tags: () => get("/transactions/tags"),
  createCategory: (body) => post("/transactions/categories", body),
  updateCategory: (id, body) => patch(`/transactions/categories/${id}`, body),
  deleteCategory: (id) => del(`/transactions/categories/${id}`),
  upload: (file) => {
    const form = new FormData();
    form.append("file", file);
    return post("/transactions/attachments", form);
  },
  downloadAttachment: (file) => download(`/transactions/attachments/${file.fileName}`, file.originalName),
  createRecurring: (body) => post("/recurring", body),
  updateRecurring: (id, body) => patch(`/recurring/${id}`, body),
  deleteRecurring: (id) => del(`/recurring/${id}`),
  runRecurring: () => post("/recurring/run"),
};

const { reducer, thunks } = createResourceSlice("transactions", {
  list: { request: (params) => get("/transactions", params), initial: { items: [], totals: {}, page: 1, pages: 1, total: 0 } },
  categories: { request: () => get("/transactions/categories"), initial: [] },
  recurring: { request: () => get("/recurring"), initial: [] },
});

export const fetchTransactions = thunks.list;
export const fetchCategories = thunks.categories;
export const fetchRecurring = thunks.recurring;
export default reducer;

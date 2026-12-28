import { createResourceSlice } from "../../app/resourceSlice.js";
import { del, download, get, patch, post, put } from "../../services/api.js";

export const goalApi = {
  create: (body) => post("/goals", body),
  update: (id, body) => patch(`/goals/${id}`, body),
  remove: (id) => del(`/goals/${id}`),
  contribute: (id, body) => post(`/goals/${id}/contributions`, body),
};

export const contactApi = {
  get: (id) => get(`/contacts/${id}`),
  create: (body) => post("/contacts", body),
  update: (id, body) => patch(`/contacts/${id}`, body),
  remove: (id) => del(`/contacts/${id}`),
};

export const invoiceApi = {
  get: (id) => get(`/invoices/${id}`),
  create: (body) => post("/invoices", body),
  update: (id, body) => put(`/invoices/${id}`, body),
  issue: (id) => post(`/invoices/${id}/issue`),
  cancel: (id) => post(`/invoices/${id}/cancel`),
  pay: (id, body) => post(`/invoices/${id}/payments`, body),
  pdf: (invoice) => download(`/invoices/${invoice.id}/pdf`, `${invoice.number}.pdf`),
};

export const ruleApi = {
  create: (body) => post("/rules", body),
  update: (id, body) => patch(`/rules/${id}`, body),
  remove: (id) => del(`/rules/${id}`),
};

export const insightApi = {
  search: (q) => get("/insights/search", { q }),
};

const { reducer, thunks } = createResourceSlice("planning", {
  goals: { request: () => get("/goals"), initial: { items: [], totals: {} } },
  contacts: { request: () => get("/contacts"), initial: [] },
  invoices: { request: (params) => get("/invoices", params), initial: { items: [], totals: {}, page: 1, pages: 1, total: 0 } },
  rules: { request: () => get("/rules"), initial: [] },
  insights: { request: (days) => get("/insights", { days }) },
  calendar: { request: (month) => get("/insights/calendar", { month }) },
});

export const fetchGoals = thunks.goals;
export const fetchContacts = thunks.contacts;
export const fetchInvoices = thunks.invoices;
export const fetchRules = thunks.rules;
export const fetchInsights = thunks.insights;
export const fetchCalendar = thunks.calendar;
export default reducer;

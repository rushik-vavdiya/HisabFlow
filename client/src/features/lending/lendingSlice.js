import { createResourceSlice } from "../../app/resourceSlice.js";
import { del, get, patch, post, put } from "../../services/api.js";

export const lendingApi = {
  list: (params) => get("/lending", params),
  get: (id) => get(`/lending/${id}`),
  addEntry: (body) => post("/lending/entries", body),
  update: (id, body) => patch(`/lending/${id}`, body),
  remove: (id) => del(`/lending/${id}`),
  sendSms: (id) => post(`/lending/${id}/sms`),
  smsSettings: () => get("/lending/sms-settings"),
  saveSmsSettings: (body) => put("/lending/sms-settings", body),
  removeSmsSettings: () => del("/lending/sms-settings"),
  testSms: (body) => post("/lending/sms-settings/test", body),
  undo: (id, entryId) => post(`/lending/${id}/entries/${entryId}/undo`),
};

const { reducer, thunks } = createResourceSlice("lending", {
  list: { request: (params) => get("/lending", params), initial: { items: [], totals: {}, people: [] } },
});

export const fetchLending = thunks.list;
export default reducer;

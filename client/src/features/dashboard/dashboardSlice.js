import { createResourceSlice } from "../../app/resourceSlice.js";
import { download, get } from "../../services/api.js";

export const reportApi = {
  export: (format, params) => download(`/reports/export/${format}`, `hisabflow-report.${format}`, params),
};

const { reducer, thunks } = createResourceSlice("dashboard", {
  summary: { request: (params) => get("/reports/dashboard", params) },
  report: { request: (params) => get("/reports", params) },
});

export const fetchDashboard = thunks.summary;
export const fetchReport = thunks.report;
export default reducer;

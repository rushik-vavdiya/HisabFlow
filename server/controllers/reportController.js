import * as reportService from "../services/reportService.js";
import { exportPdf, exportExcel } from "../services/exportService.js";
import { apiError, getContext, handle } from "../utils/api.js";

export const dashboard = handle("Dashboard", (req) => reportService.getDashboard(getContext(req), req.filters));
export const report = handle("Report", (req) => reportService.getReport(getContext(req), req.filters));

// Streams the report as a PDF or Excel download
export const exportReport = async (req, res, next) => {
  try {
    const { format } = req.params;
    if (!["pdf", "xlsx"].includes(format)) throw apiError(400, "Use pdf or xlsx");
    const data = await reportService.getReport(getContext(req), req.filters);
    res.attachment(`hisabflow-report-${data.range.from}-${data.range.to}.${format}`);
    if (format === "pdf") exportPdf(data, req.workspace.name, res);
    else await exportExcel(data, req.workspace.name, res);
  } catch (error) {
    next(error);
  }
};

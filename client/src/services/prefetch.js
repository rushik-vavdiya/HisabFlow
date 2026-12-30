import { get, getWorkspaceId } from "./api.js";

// First requests of the most used pages, with the same parameters the pages send
const PAGE_REQUESTS = {
  "/dashboard": [["/reports/dashboard", { range: "this_month" }]],
  "/transactions": [["/transactions", { page: 1, hideReversed: "true", sort: "-date", search: "" }]],
  "/bills": [["/bills", { status: "", type: "", page: 1, search: "" }]],
  "/lending": [["/lending", { view: "all", search: "" }]],
  "/loans": [["/loans/overview"], ["/loans", { search: "" }]],
  "/invoices": [["/invoices", { status: "", page: 1, search: "" }]],
  "/reports": [["/reports", { range: "this_year" }]],
};

// Starts the opening requests together once the session is restored. Pages pick them up from the API cache.
export const prefetchApp = (path) => {
  const requests = [["/workspaces"]];
  if (getWorkspaceId()) requests.push(...(PAGE_REQUESTS[path] || []), ["/accounts"], ["/subscriptions"], ["/notifications"]);
  for (const [url, params] of requests) get(url, params).catch(() => {});
};

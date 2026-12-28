import * as planning from "../services/planningService.js";
import * as insight from "../services/insightService.js";
import { exportInvoicePdf } from "../services/exportService.js";
import { getContext, handle } from "../utils/api.js";

const route = (message, fn, status) => handle(message, (req) => fn(getContext(req), req), status);

export const listGoals = route("Goals", (ctx) => planning.listGoals(ctx));
export const createGoal = route("Goal created", (ctx, req) => planning.createGoal(ctx, req.body), 201);
export const updateGoal = route("Goal updated", (ctx, req) => planning.updateGoal(ctx, req.params.id, req.body));
export const deleteGoal = route("Goal deleted", (ctx, req) => planning.deleteGoal(ctx, req.params.id));
export const contribute = route("Goal updated", (ctx, req) => planning.contributeToGoal(ctx, req.params.id, req.body));

export const listContacts = route("Contacts", (ctx) => planning.listContacts(ctx));
export const getContact = route("Contact", (ctx, req) => planning.getContact(ctx, req.params.id));
export const createContact = route("Contact created", (ctx, req) => planning.createContact(ctx, req.body), 201);
export const updateContact = route("Contact updated", (ctx, req) => planning.updateContact(ctx, req.params.id, req.body));
export const deleteContact = route("Contact deleted", (ctx, req) => planning.deleteContact(ctx, req.params.id));

export const listInvoices = route("Invoices", (ctx, req) => planning.listInvoices(ctx, req.filters));
export const getInvoice = route("Invoice", (ctx, req) => planning.getInvoice(ctx, req.params.id));
export const createInvoice = route("Invoice created", (ctx, req) => planning.createInvoice(ctx, req.body), 201);
export const updateInvoice = route("Invoice updated", (ctx, req) => planning.updateInvoice(ctx, req.params.id, req.body));
export const issueInvoice = route("Invoice issued", (ctx, req) => planning.issueInvoice(ctx, req.params.id));
export const cancelInvoice = route("Invoice cancelled", (ctx, req) => planning.cancelInvoice(ctx, req.params.id));
export const payInvoice = route("Payment recorded", (ctx, req) => planning.payInvoice(ctx, req.params.id, req.body));
export const invoicePdf = async (req, res, next) => {
  try {
    const invoice = await planning.getInvoice(getContext(req), req.params.id);
    res.attachment(`${invoice.number}.pdf`);
    exportInvoicePdf(invoice, req.workspace.name, res);
  } catch (error) {
    next(error);
  }
};

export const listRules = route("Rules", (ctx) => planning.listRules(ctx));
export const createRule = route("Rule created", (ctx, req) => planning.createRule(ctx, req.body), 201);
export const updateRule = route("Rule updated", (ctx, req) => planning.updateRule(ctx, req.params.id, req.body));
export const deleteRule = route("Rule deleted", (ctx, req) => planning.deleteRule(ctx, req.params.id));

export const insights = route("Insights", (ctx, req) => insight.getInsights(ctx, req.filters));
export const calendar = route("Calendar", (ctx, req) => insight.getCalendar(ctx, req.filters.month));
export const search = route("Search results", (ctx, req) => insight.globalSearch(ctx, req.filters.q));

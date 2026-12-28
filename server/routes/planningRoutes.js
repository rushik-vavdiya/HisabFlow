import { Router } from "express";
import * as c from "../controllers/planningController.js";
import * as s from "../validators/planningValidator.js";
import { validate, validateQuery, checkId } from "../middleware/validate.js";
import { permit } from "../middleware/auth.js";
import { requireFeature } from "../middleware/feature.js";

const scopedRouter = () => {
  const router = Router();
  router.param("id", checkId);
  return router;
};

export const goalRoutes = scopedRouter();
goalRoutes.get("/", c.listGoals);
goalRoutes.post("/", permit("manage"), validate(s.goalSchema), c.createGoal);
goalRoutes.patch("/:id", permit("manage"), validate(s.updateGoalSchema), c.updateGoal);
goalRoutes.delete("/:id", permit("manage"), c.deleteGoal);
goalRoutes.post("/:id/contributions", permit("record"), validate(s.contributionSchema), c.contribute);

export const contactRoutes = scopedRouter();
contactRoutes.get("/", c.listContacts);
contactRoutes.post("/", permit("record"), validate(s.contactSchema), c.createContact);
contactRoutes.get("/:id", c.getContact);
contactRoutes.patch("/:id", permit("manage"), validate(s.updateContactSchema), c.updateContact);
contactRoutes.delete("/:id", permit("manage"), c.deleteContact);

export const invoiceRoutes = scopedRouter();
invoiceRoutes.get("/", validateQuery(s.invoiceQuery), c.listInvoices);
invoiceRoutes.post("/", permit("record"), validate(s.invoiceSchema), c.createInvoice);
invoiceRoutes.get("/:id", c.getInvoice);
invoiceRoutes.get("/:id/pdf", c.invoicePdf);
invoiceRoutes.put("/:id", permit("manage"), validate(s.invoiceSchema), c.updateInvoice);
invoiceRoutes.post("/:id/issue", permit("record"), c.issueInvoice);
invoiceRoutes.post("/:id/cancel", permit("manage"), c.cancelInvoice);
invoiceRoutes.post("/:id/payments", permit("record"), validate(s.invoicePaymentSchema), c.payInvoice);

export const ruleRoutes = scopedRouter();
ruleRoutes.get("/", c.listRules);
ruleRoutes.post("/", permit("manage"), validate(s.ruleSchema), c.createRule);
ruleRoutes.patch("/:id", permit("manage"), validate(s.updateRuleSchema), c.updateRule);
ruleRoutes.delete("/:id", permit("manage"), c.deleteRule);

export const insightRoutes = Router();
insightRoutes.get("/", permit("reports"), requireFeature("insights"), validateQuery(s.forecastQuery), c.insights);
insightRoutes.get("/calendar", validateQuery(s.calendarQuery), c.calendar);
insightRoutes.get("/search", validateQuery(s.searchQuery), c.search);

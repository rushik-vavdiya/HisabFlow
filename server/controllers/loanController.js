import * as loanService from "../services/loanService.js";
import * as emiService from "../services/emiService.js";
import { getContext, handle } from "../utils/api.js";

export const list = handle("Loans", (req) => loanService.listLoans(getContext(req), req.filters));
export const overview = handle("Loan overview", (req) => loanService.getLoanOverview(getContext(req)));
export const preview = handle("Schedule preview", (req) => loanService.previewSchedule(req.body));
export const create = handle("Loan created", (req) => loanService.createLoan(getContext(req), req.body), 201);
export const get = handle("Loan", (req) => loanService.getLoan(getContext(req), req.params.id));
export const update = handle("Loan updated", (req) => loanService.updateLoan(getContext(req), req.params.id, req.body));
export const schedule = handle("Loan schedule", (req) => loanService.getSchedule(getContext(req), req.params.id, req.filters.version));
export const recalculate = handle("Schedule recalculated", (req) => loanService.recalculateLoan(getContext(req), req.params.id, req.body));
export const holiday = handle("Payment holiday applied", (req) => loanService.takeHoliday(getContext(req), req.params.id));
export const history = handle("Loan history", (req) => loanService.getLoanHistory(getContext(req), req.params.id));
export const prepay = handle("Prepayment recorded", (req) => emiService.prepayLoan(getContext(req), req.params.id, req.body), 201);
export const closureQuote = handle("Closure quote", (req) => emiService.getClosureQuote(getContext(req), req.params.id, req.filters.date));
export const close = handle("Loan closed", (req) => emiService.closeLoan(getContext(req), req.params.id, req.body), 201);

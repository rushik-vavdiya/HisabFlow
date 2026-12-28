import * as accountService from "../services/accountService.js";
import { getContext, handle } from "../utils/api.js";

export const list = handle("Accounts", (req) => accountService.listAccounts(getContext(req), { includeArchived: req.query.includeArchived === "true" }));
export const get = handle("Account", (req) => accountService.getAccount(getContext(req), req.params.id));
export const create = handle("Account created", (req) => accountService.createAccount(getContext(req), req.body), 201);
export const update = handle("Account updated", (req) => accountService.updateAccount(getContext(req), req.params.id, req.body));
export const deposit = handle("Deposit recorded", (req) => accountService.moveFunds(getContext(req), req.params.id, "deposit", req.body), 201);
export const withdraw = handle("Withdrawal recorded", (req) => accountService.moveFunds(getContext(req), req.params.id, "withdrawal", req.body), 201);
export const transfer = handle("Transfer completed", (req) => accountService.transferFunds(getContext(req), req.body), 201);
export const statement = handle("Statement", (req) => accountService.getStatement(getContext(req), req.params.id, req.filters));
export const reconcile = handle("Account reconciled", (req) => accountService.reconcileAccount(getContext(req), req.params.id, req.body));

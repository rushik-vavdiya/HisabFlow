import * as billService from "../services/billService.js";
import { getContext, handle } from "../utils/api.js";

export const list = handle("Bills", (req) => billService.listBills(getContext(req), req.filters));
export const get = handle("Bill", (req) => billService.getBill(getContext(req), req.params.id));
export const create = handle("Bill created", (req) => billService.createBill(getContext(req), req.body), 201);
export const update = handle("Bill updated", (req) => billService.updateBill(getContext(req), req.params.id, req.body));
export const cancel = handle("Bill cancelled", (req) => billService.cancelBill(getContext(req), req.params.id));
export const pay = handle("Bill payment recorded", (req) => billService.payBill(getContext(req), req.params.id, req.body), 201);

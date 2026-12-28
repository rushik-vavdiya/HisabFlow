import * as emiService from "../services/emiService.js";
import { getContext, handle } from "../utils/api.js";

export const list = handle("EMIs", (req) => emiService.listEmis(getContext(req), req.filters));
export const history = handle("EMI history", (req) => emiService.listEmiHistory(getContext(req), req.filters));
export const get = handle("EMI", (req) => emiService.getEmi(getContext(req), req.params.id));
export const pay = handle("EMI paid", (req) => emiService.payInstallment(getContext(req), req.params.id, req.body), 201);
export const payPartial = handle("Partial EMI payment recorded", (req) => emiService.payInstallment(getContext(req), req.params.id, req.body, { partial: true }), 201);
export const lateFee = handle("Late fee added", (req) => emiService.addLateFee(getContext(req), req.params.id, req.body.amount));

import * as cardService from "../services/creditCardService.js";
import * as accountService from "../services/accountService.js";
import { getContext, handle } from "../utils/api.js";

export const list = handle("Credit cards", (req) => cardService.listCards(getContext(req)));
export const get = handle("Credit card", (req) => cardService.getCard(getContext(req), req.params.id));
export const create = handle("Credit card added", (req) => accountService.createAccount(getContext(req), { ...req.body, type: "credit_card" }), 201);
export const pay = handle("Card payment recorded", (req) => cardService.payCard(getContext(req), req.params.id, req.body), 201);
export const charge = handle("Card charge recorded", (req) => cardService.chargeCard(getContext(req), req.params.id, req.body), 201);

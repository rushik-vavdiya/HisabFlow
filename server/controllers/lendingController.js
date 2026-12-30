import * as lending from "../services/lendingService.js";
import { sendSmsNow } from "../services/lendingSmsService.js";
import * as sms from "../services/smsSettingService.js";
import { getContext, handle } from "../utils/api.js";

const route = (message, fn, status) => handle(message, (req) => fn(getContext(req), req), status);

export const listParties = route("People", (ctx, req) => lending.listParties(ctx, req.filters));
export const getParty = route("Person", (ctx, req) => lending.getParty(ctx, req.params.id));
export const createParty = route("Person added", (ctx, req) => lending.createParty(ctx, req.body), 201);
export const updateParty = route("Saved", (ctx, req) => lending.updateParty(ctx, req.params.id, req.body));
export const deleteParty = route("Person removed", (ctx, req) => lending.deleteParty(ctx, req.params.id));
export const addEntry = route("Entry saved", (ctx, req) => lending.addEntry(ctx, req.body), 201);
export const undoEntry = route("Entry undone", (ctx, req) => lending.undoEntry(ctx, req.params.id, req.params.entryId));
export const sendSms = route("SMS sent", (ctx, req) => sendSmsNow(ctx, req.params.id));
export const getSmsSettings = route("SMS settings", (ctx) => sms.getSettings(ctx));
export const saveSmsSettings = route("SMS settings saved", (ctx, req) => sms.saveSettings(ctx, req.body));
export const removeSmsSettings = route("SMS settings removed", (ctx) => sms.removeSettings(ctx));
export const testSms = route("Test SMS sent", (ctx, req) => sms.sendTest(ctx, req.body));

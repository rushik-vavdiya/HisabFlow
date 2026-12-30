import * as push from "../services/pushService.js";
import { apiError, handle } from "../utils/api.js";

export const publicKey = handle("Push key", () => push.getPublicKey());
export const subscribe = handle("Notifications turned on", (req) => push.subscribe(req.user._id, req.sessionId, req.body));
export const unsubscribe = handle("Notifications turned off", (req) => push.unsubscribe(req.user._id, req.body.endpoint));
export const sendTest = handle("Test notification sent", async (req) => {
  const sent = await push.pushToUsers([req.user._id], { title: "HisabFlow", body: "Notifications are working.", url: "/settings", tag: "test" });
  if (!sent) throw apiError(400, "The notification could not be sent. Turn notifications off and on again on this device.");
  return { sent };
});

import { get, post } from "./api.js";

export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const toBytes = (value) => {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
};

export const currentSubscription = async () => {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/sw.js");
  return (await registration?.pushManager.getSubscription()) ?? null;
};

const save = (subscription) => post("/push/subscribe", subscription.toJSON());

// Asks the browser for permission and registers this device
export const enablePush = async () => {
  if ((await Notification.requestPermission()) !== "granted") {
    throw new Error("Notifications are blocked. Allow them for this site in your browser settings.");
  }
  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const { publicKey } = await get("/push/key");
  const subscription = (await registration.pushManager.getSubscription())
    ?? (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) }));
  await save(subscription);
};

export const disablePush = async () => {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await post("/push/unsubscribe", { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
};

// A new login is a new session, so an enabled device registers itself again
export const syncPush = async () => {
  try {
    const subscription = await currentSubscription();
    if (subscription && Notification.permission === "granted") await save(subscription);
  } catch {
    // Tried again on the next visit
  }
};

export const sendTestPush = () => post("/push/test");

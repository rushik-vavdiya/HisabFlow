import webpush from "web-push";
import { PushKey, PushSubscription } from "../models/Push.js";
import { Session } from "../models/Session.js";
import { Workspace } from "../models/Workspace.js";
import { env, isTest } from "../config/env.js";
import { logger } from "../config/logger.js";

// Test runs read the latest pushes from here
export const testPushes = [];

let keysPromise = null;

// Keys from the environment win. Otherwise a pair is created once and kept in the database, so no setup is needed.
const loadKeys = async () => {
  if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY };
  return PushKey.findOneAndUpdate({ name: "vapid" }, { $setOnInsert: webpush.generateVAPIDKeys() }, { upsert: true, returnDocument: "after" }).lean();
};

const getKeys = () => {
  keysPromise ??= loadKeys().catch((error) => { keysPromise = null; throw error; });
  return keysPromise;
};

export const getPublicKey = async () => ({ publicKey: (await getKeys()).publicKey });

export const subscribe = async (userId, sessionId, { endpoint, keys }) => {
  await PushSubscription.updateOne({ endpoint }, { user: userId, session: sessionId, keys }, { upsert: true });
  return { subscribed: true };
};

export const unsubscribe = async (userId, endpoint) => {
  await PushSubscription.deleteOne({ user: userId, endpoint });
  return { subscribed: false };
};

// Sends to every browser of these users that is still logged in, and forgets the ones that have gone
export const pushToUsers = async (userIds, payload) => {
  const subscriptions = await PushSubscription.find({ user: { $in: userIds } }).lean();
  if (!subscriptions.length) return 0;
  const live = await Session.find({ _id: { $in: subscriptions.map((item) => item.session) }, expiresAt: { $gt: new Date() } }).distinct("_id");
  const liveIds = new Set(live.map(String));
  const targets = subscriptions.filter((item) => liveIds.has(String(item.session)));
  if (!targets.length) return 0;

  const { publicKey, privateKey } = await getKeys();
  const vapidDetails = { subject: `mailto:${env.MAIL_FROM_EMAIL || "admin@example.com"}`, publicKey, privateKey };
  const results = await Promise.all(targets.map(async ({ _id, endpoint, keys }) => {
    if (isTest) {
      testPushes.push({ endpoint, ...payload });
      return true;
    }
    try {
      await webpush.sendNotification({ endpoint, keys }, JSON.stringify(payload), { vapidDetails, TTL: 24 * 60 * 60, urgency: "high", timeout: 10000 });
      return true;
    } catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) await PushSubscription.deleteOne({ _id });
      else logger.warn(`Push failed: ${error.statusCode || ""} ${error.message}`);
      return false;
    }
  }));
  return results.filter(Boolean).length;
};

export const pushToWorkspace = async (workspaceId, payload) => {
  const workspace = await Workspace.findById(workspaceId).select("members.user").lean();
  return workspace ? pushToUsers(workspace.members.map((member) => member.user), payload) : 0;
};

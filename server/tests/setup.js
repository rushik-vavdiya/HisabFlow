import crypto from "node:crypto";
import fs from "node:fs";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:1/test";
process.env.DB_NAME = "hisabflow_test";
process.env.JWT_ACCESS_SECRET = "test-secret-that-is-at-least-32-characters-long";
process.env.PAYMENT_GATEWAY = "sandbox";
process.env.ENABLE_JOBS = "false";
// A made-up gateway; tests replace fetch so nothing leaves the machine
process.env.SMS_GATEWAY_URL = "http://sms.test/messages";
process.env.SMS_GATEWAY_USERNAME = "test-user";
process.env.SMS_GATEWAY_PASSWORD = "test-pass";
process.env.SMS_OWNER_EMAIL = "lender@example.com";

let replSet;
export let app;
export let outbox;

// Starts an in-memory replica set and loads the app
export const startTestApp = async () => {
  const windowsBinary = "C:/Program Files/MongoDB/Server/9.0/bin/mongod.exe";
  const binary = fs.existsSync(windowsBinary) ? { systemBinary: windowsBinary, version: "9.0.8" } : undefined;
  replSet = await MongoMemoryReplSet.create({ binary, replSet: { count: 1, storageEngine: "wiredTiger" } });
  ({ default: app } = await import("../app.js"));
  ({ testOutbox: outbox } = await import("../config/mailer.js"));
  await mongoose.connect(replSet.getUri(), { dbName: "hisabflow_test" });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const { seedPlans } = await import("../services/subscriptionService.js");
  await seedPlans();
};

export const stopTestApp = async () => {
  await mongoose.disconnect();
  await replSet?.stop();
};

export const latestCode = (email) => [...outbox].reverse().find((mail) => mail.to === email).text.match(/\d{6}/)[0];

// Registers and verifies a user, returning an API helper bound to their workspace
export const createUser = async (email) => {
  const agent = request.agent(app);
  await agent.post("/api/v1/auth/register").send({ name: "Test User", email, password: "Password123" }).expect(201);
  const verified = await agent.post("/api/v1/auth/verify-email").send({ email, otp: latestCode(email) }).expect(200);
  const token = verified.body.data.accessToken;
  const workspaces = await agent.get("/api/v1/workspaces").set("Authorization", `Bearer ${token}`).expect(200);
  return apiClient(agent, token, workspaces.body.data[0].id);
};

export const apiClient = (agent, token, workspaceId) => {
  const call = (method) => (url, body, key = crypto.randomUUID()) => {
    const req = agent[method](`/api/v1${url}`)
      .set("Authorization", `Bearer ${token}`)
      .set("X-Workspace-Id", workspaceId)
      .set("Idempotency-Key", key);
    return body === undefined ? req : req.send(body);
  };
  const ok = async (promise) => {
    const res = await promise;
    if (res.status >= 400) throw new Error(`${res.status}: ${res.body.message}`);
    return res.body.data;
  };
  return { agent, token, workspaceId, get: call("get"), post: call("post"), put: call("put"), patch: call("patch"), del: call("delete"), ok };
};

export const rupees = (value) => Math.round(value * 100);

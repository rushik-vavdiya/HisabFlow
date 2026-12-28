import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import * as setup from "./setup.js";

let app;
let api;

before(async () => {
  await setup.startTestApp();
  app = (await import("../app.js")).default;
  api = await setup.createUser("plans@example.com");
});
after(setup.stopTestApp);

test("public plans and contact form", async () => {
  const { data } = (await request(app).get("/api/v1/public/plans").expect(200)).body;
  const pro = data.plans.find((p) => p.code === "pro");
  assert.ok(pro.yearlyPrice > 0 && pro.yearlyPrice < pro.price * 12);
  assert.ok(data.features.insights);
  await request(app).post("/api/v1/public/contact").send({ name: "Asha", email: "asha@example.com", message: "short" }).expect(400);
  await request(app).post("/api/v1/public/contact").send({ name: "Asha", email: "asha@example.com", topic: "sales", message: "I would like to know more." }).expect(201);
});

test("plan features and yearly billing", async () => {
  const blocked = await api.get("/insights").expect(402);
  assert.equal(blocked.body.code, "PLAN_FEATURE");
  await api.get("/invoices").expect(402);
  await api.ok(api.get("/insights/calendar"));

  const yearly = await api.ok(api.post("/subscriptions/change", { planCode: "pro", billingCycle: "yearly" }));
  assert.equal(yearly.billingCycle, "yearly");
  assert.ok(new Date(yearly.currentPeriodEnd) - new Date() > 360 * 86400000);
  await api.ok(api.get("/insights"));
  await api.get("/invoices").expect(402);
  await api.post("/subscriptions/change", { planCode: "pro", billingCycle: "yearly" }).expect(400);
  await api.post("/subscriptions/change", { planCode: "pro", billingCycle: "weekly" }).expect(400);

  const overview = await api.ok(api.get("/subscriptions"));
  assert.equal(overview.payments[0].amount, overview.subscription.plan.yearlyPrice);
  await api.ok(api.post("/subscriptions/change", { planCode: "business" }));
  await api.ok(api.get("/invoices"));
});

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

test("only the public plans may be cached, and admin edits show at once", async () => {
  const plans = await request(app).get("/api/v1/public/plans").expect(200);
  assert.match(plans.headers["cache-control"], /public.*s-maxage=\d+.*stale-while-revalidate=\d+/);
  assert.equal(plans.headers["set-cookie"], undefined);
  for (const url of ["/accounts", "/reports/dashboard", "/transactions", "/subscriptions"]) {
    assert.equal((await api.get(url).expect(200)).headers["cache-control"], "private, no-cache");
  }

  const { updatePlan } = await import("../services/adminService.js");
  const pro = plans.body.data.plans.find((p) => p.code === "pro");
  const descriptionNow = async () => (await request(app).get("/api/v1/public/plans")).body.data.plans.find((p) => p.code === "pro").description;
  await updatePlan(pro.id, { description: "Changed by an admin" });
  assert.equal(await descriptionNow(), "Changed by an admin");
  await updatePlan(pro.id, { description: pro.description });
  assert.equal(await descriptionNow(), pro.description);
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

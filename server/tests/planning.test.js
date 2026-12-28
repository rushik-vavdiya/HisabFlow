import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import * as setup from "./setup.js";

const { rupees } = setup;
let api;
let other;
let todayKey;
let offset;
let bank;
let savings;

before(async () => {
  await setup.startTestApp();
  const dates = await import("../utils/dates.js");
  todayKey = dates.dayKey(dates.today());
  offset = (days) => dates.dayKey(dates.addDays(todayKey, days));
  api = await setup.createUser("planner@example.com");
  other = await setup.createUser("stranger@example.com");
  await api.ok(api.post("/subscriptions/change", { planCode: "business" }));
  await other.ok(other.post("/subscriptions/change", { planCode: "business", billingCycle: "yearly" }));
  bank = (await api.ok(api.post("/accounts", { name: "Bank", type: "bank", openingBalance: rupees(100000), openingDate: todayKey }))).id;
  savings = (await api.ok(api.post("/accounts", { name: "Savings", type: "bank", openingBalance: 0, openingDate: todayKey }))).id;
});
after(setup.stopTestApp);

const balance = async (id) => (await api.ok(api.get(`/accounts/${id}`))).balance;

test("goals track contributions and transfers", async () => {
  const goal = await api.ok(api.post("/goals", { name: "Trip", category: "travel", targetAmount: rupees(10000), targetDate: offset(90), account: savings }));
  let updated = await api.ok(api.post(`/goals/${goal.id}/contributions`, { amount: rupees(4000), date: todayKey, fromAccount: bank }));
  assert.equal(updated.savedAmount, rupees(4000));
  assert.equal(await balance(savings), rupees(4000));
  await api.post(`/goals/${goal.id}/contributions`, { amount: rupees(5000), kind: "withdrawal", date: todayKey }).expect(400);
  updated = await api.ok(api.post(`/goals/${goal.id}/contributions`, { amount: rupees(6000), date: todayKey }));
  assert.equal(updated.status, "achieved");
  await other.post(`/goals/${goal.id}/contributions`, { amount: rupees(1), date: todayKey }).expect(404);
  const dashboard = await api.ok(api.get("/reports/dashboard"));
  assert.equal(dashboard.totals.expense, 0);
});

test("invoices price items and collect income", async () => {
  const contact = await api.ok(api.post("/contacts", { name: "Acme", kind: "customer" }));
  await api.post("/contacts", { name: "acme" }).expect(409);
  const invoice = await api.ok(api.post("/invoices", {
    contact: contact.id, issueDate: todayKey, dueDate: offset(10), taxPercent: 18, discount: rupees(100),
    items: [{ description: "Design", quantity: 2, unitPrice: rupees(550) }],
  }));
  assert.equal(invoice.number, "INV-0001");
  assert.equal(invoice.total, rupees(1180));
  await api.post(`/invoices/${invoice.id}/payments`, { amount: rupees(2000), account: bank, date: todayKey }).expect(400);
  const paid = await api.ok(api.post(`/invoices/${invoice.id}/payments`, { amount: rupees(1180), account: bank, date: todayKey }));
  assert.equal(paid.status, "paid");
  const [row] = await api.ok(api.get("/contacts"));
  assert.equal(row.received, rupees(1180));
  const pdf = await api.get(`/invoices/${invoice.id}/pdf`).expect(200);
  assert.match(pdf.headers["content-type"], /pdf/);
  await other.get(`/invoices/${invoice.id}`).expect(404);
  await api.del(`/contacts/${contact.id}`).expect(400);
});

test("imports apply rules, skip duplicates and export CSV", async () => {
  await api.ok(api.post("/rules", { keyword: "swiggy", kind: "expense", category: "Food", tags: ["Lunch"] }));
  const rows = [{ date: todayKey, type: "expense", amount: rupees(300), description: "Swiggy order" }];
  assert.deepEqual(await api.ok(api.post("/transactions/import", { account: bank, rows })), { imported: 1, skipped: 0 });
  assert.deepEqual(await api.ok(api.post("/transactions/import", { account: bank, rows })), { imported: 0, skipped: 1 });
  const tagged = await api.ok(api.get("/transactions?tag=lunch"));
  assert.equal(tagged.items[0].category, "Food");
  const csv = await api.get("/transactions/export?tag=lunch").expect(200);
  assert.match(csv.text, /Swiggy order/);
  const before = await balance(bank);
  await api.post("/transactions/import", { account: bank, rows: [
    { date: todayKey, type: "expense", amount: rupees(10), description: "ok" },
    { date: todayKey, type: "expense", amount: rupees(9999999), description: "too much" },
  ] }).expect(400);
  assert.equal(await balance(bank), before);
});

test("insights, calendar, search and budget copy", async () => {
  await api.ok(api.post("/bills", { name: "Power", type: "electricity", amount: rupees(1000), dueDate: todayKey }));
  const insights = await api.ok(api.get("/insights?days=30"));
  assert.equal(insights.forecast.series.length, 31);
  assert.ok(insights.health.score >= 0 && insights.health.score <= 100);
  const calendar = await api.ok(api.get(`/insights/calendar?month=${todayKey.slice(0, 7)}`));
  assert.ok(calendar.events.some((e) => e.name === "Power"));
  const found = await api.ok(api.get("/insights/search?q=pow"));
  assert.equal(found[0].group, "Bills");
  assert.equal((await other.ok(other.get("/insights/search?q=pow"))).length, 0);
  await api.ok(api.post("/budgets", { month: "2030-01", category: "Food", limit: rupees(500) }));
  assert.equal((await api.ok(api.post("/budgets/copy", { month: "2030-02" }))).copied, 1);
});

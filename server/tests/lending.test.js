import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import * as setup from "./setup.js";

const { rupees } = setup;
let api;
let other;
let bank;
let todayKey;
let offset;
let sendReminders;

before(async () => {
  await setup.startTestApp();
  const dates = await import("../utils/dates.js");
  ({ sendReminders } = await import("../jobs/scheduler.js"));
  todayKey = dates.dayKey(dates.today());
  offset = (days) => dates.dayKey(dates.addDays(todayKey, days));
  api = await setup.createUser("lender@example.com");
  other = await setup.createUser("outsider@example.com");
  bank = (await api.ok(api.post("/accounts", { name: "Bank", type: "bank", openingBalance: rupees(10000), openingDate: todayKey }))).id;
});
after(setup.stopTestApp);

const balance = async () => (await api.ok(api.get(`/accounts/${bank}`))).balance;
const dashboard = () => api.ok(api.get("/reports/dashboard"));

test("money given moves the account but is neither expense nor lost net worth", async () => {
  const before = (await dashboard()).balances.netWorth;
  const party = await api.ok(api.post("/lending/entries", { name: "Ravi", kind: "gave", amount: rupees(3000), date: todayKey, account: bank, dueDate: offset(1) }));
  assert.equal(party.balance, rupees(3000));
  assert.equal(party.status, "receive");
  assert.equal(await balance(), rupees(7000));
  const after = await dashboard();
  assert.equal(after.totals.expense, 0);
  assert.equal(after.balances.peopleOwe, rupees(3000));
  assert.equal(after.balances.netWorth, before);
  assert.equal(after.upcomingLending[0].name, "Ravi");
});

test("a due date raises one reminder and shows on the calendar", async () => {
  await sendReminders();
  await sendReminders();
  const { items } = await api.ok(api.get("/notifications"));
  assert.equal(items.filter((n) => n.type === "lending").length, 1);
  const calendar = await api.ok(api.get(`/insights/calendar?month=${offset(1).slice(0, 7)}`));
  assert.ok(calendar.events.some((e) => e.kind === "lending" && e.direction === "in"));
});

test("repaying clears the reminder, and undo restores the money", async () => {
  const [ravi] = (await api.ok(api.get("/lending"))).items;
  const settled = await api.ok(api.post("/lending/entries", { party: ravi.id, kind: "got", amount: rupees(3000), date: todayKey, account: bank }));
  assert.equal(settled.status, "settled");
  assert.equal(settled.dueDate, undefined);
  assert.equal(await balance(), rupees(10000));

  const undone = await api.ok(api.post(`/lending/${ravi.id}/entries/${settled.entries[1].id}/undo`));
  assert.equal(undone.balance, rupees(3000));
  assert.equal(await balance(), rupees(7000));
  await api.post(`/lending/${ravi.id}/entries/${settled.entries[1].id}/undo`).expect(400);
  await api.del(`/lending/${ravi.id}`).expect(400);
});

test("borrowing without an account only records the debt", async () => {
  const party = await api.ok(api.post("/lending/entries", { name: "Meena", phone: "98765 43210", kind: "got", amount: rupees(500), date: todayKey }));
  assert.equal(party.status, "pay");
  assert.equal(await balance(), rupees(7000));
  await api.post("/lending/entries", { name: "meena", kind: "got", amount: 1, date: todayKey }).expect(409);
  const list = await api.ok(api.get("/lending?view=pay"));
  assert.equal(list.items.length, 1);
  assert.equal(list.totals.receive, rupees(3000));
  assert.equal(list.totals.pay, rupees(500));
  const cleared = await api.ok(api.post("/lending", { name: "Amit" }));
  await api.patch(`/lending/${cleared.id}`, { dueDate: offset(3) }).expect(400);
  await api.ok(api.del(`/lending/${cleared.id}`));
});

test("a retried entry is saved once, and other workspaces cannot see it", async () => {
  const body = { name: "Kiran", kind: "gave", amount: rupees(100), date: todayKey };
  const first = await api.ok(api.post("/lending/entries", body, "same-key"));
  const second = await api.ok(api.post("/lending/entries", body, "same-key"));
  assert.equal(second.id, first.id);
  assert.equal(second.balance, rupees(100));
  await other.get(`/lending/${first.id}`).expect(404);
  await other.post("/lending/entries", { party: first.id, kind: "got", amount: 1, date: todayKey }).expect(404);
  assert.equal((await other.ok(other.get("/lending"))).items.length, 0);
});

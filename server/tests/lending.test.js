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

test("a due date texts the person once, without any product name", async () => {
  const { sendDueSms } = await import("../services/lendingSmsService.js");
  const sent = [];
  let status = 500;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    sent.push({ url, body: JSON.parse(options.body) });
    return { ok: status < 300, status };
  };
  try {
    const party = await api.ok(api.post("/lending/entries", { name: "Farhan", phone: "90000 00009", kind: "gave", amount: rupees(250), date: todayKey, dueDate: todayKey, smsReminder: true }));
    await sendDueSms({ hour: 3 });
    assert.equal(sent.length, 0, "nothing is sent at night");

    await sendDueSms({ hour: 10 });
    status = 202;
    await sendDueSms({ hour: 11 });
    await sendDueSms({ hour: 12 });
    assert.equal(sent.length, 2, "a failure is retried, a success is not repeated");
    assert.equal(sent[0].body.id, sent[1].body.id);
    assert.deepEqual(sent[1].body.phoneNumbers, ["+919000000009"]);
    assert.match(sent[1].body.textMessage.text, /Test User: Rs 250 is pending/);
    assert.doesNotMatch(sent[1].body.textMessage.text, /hisab/i);
    assert.ok((await api.ok(api.get(`/lending/${party.id}`))).smsSentAt);
    await api.post(`/lending/${party.id}/sms`).expect(429);

    const theirs = await other.ok(other.post("/lending/entries", { name: "Zed", phone: "9000000008", kind: "gave", amount: rupees(10), date: todayKey, dueDate: todayKey, smsReminder: true }));
    await other.post(`/lending/${theirs.id}/sms`).expect(403);
    await sendDueSms({ hour: 10 });
    assert.equal(sent.length, 2, "other accounts cannot use the gateway");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("a workspace can save its own gateway, and the password stays secret", async () => {
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    sent.push(options.headers.Authorization);
    return { ok: true, status: 202 };
  };
  try {
    assert.equal((await other.ok(other.get("/lending/sms-settings"))).configured, false);
    await other.post("/lending/sms-settings/test", { phone: "9000000007" }).expect(400);
    const saved = await other.ok(other.put("/lending/sms-settings", { username: "OWNUSER", password: "own-secret" }));
    assert.deepEqual(saved, { configured: true, source: "saved", username: "OWNUSER" });

    const { SmsSetting } = await import("../models/SmsSetting.js");
    assert.doesNotMatch((await SmsSetting.findOne().lean()).password, /own-secret/);

    await other.ok(other.post("/lending/sms-settings/test", { phone: "9000000007" }));
    const [person] = (await other.ok(other.get("/lending"))).items;
    await other.patch(`/lending/${person.id}`, { phone: "9000000006" }).expect(200);
    await other.ok(other.post(`/lending/${person.id}/sms`));
    const expected = `Basic ${Buffer.from("OWNUSER:own-secret").toString("base64")}`;
    assert.ok(sent.length >= 2 && sent.every((header) => header === expected));

    assert.equal((await api.ok(api.get("/lending/sms-settings"))).source, "server");
    assert.equal((await other.ok(other.del("/lending/sms-settings"))).configured, false);
  } finally {
    globalThis.fetch = realFetch;
  }
});

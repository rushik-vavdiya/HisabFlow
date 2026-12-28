import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import * as setup from "./setup.js";

const { rupees } = setup;
let api;
let todayKey;
let addDays;
let dayKey;

before(async () => {
  await setup.startTestApp();
  const dates = await import("../utils/dates.js");
  ({ addDays, dayKey } = dates);
  todayKey = dayKey(dates.today());
  api = await setup.createUser("owner@example.com");
  await api.ok(api.post("/subscriptions/change", { planCode: "business" }));
});
after(setup.stopTestApp);

const offset = (days) => dayKey(addDays(todayKey, days));
const balance = async (id) => (await api.ok(api.get(`/accounts/${id}`))).balance;
const totals = async () => (await api.ok(api.get("/reports/dashboard?range=this_month"))).totals;
const ids = {};

test("login, refresh rotation and logout", async () => {
  const agent = request.agent(setup.app);
  const login = await agent.post("/api/v1/auth/login").send({ email: "owner@example.com", password: "Password123" }).expect(200);
  const cookie = login.headers["set-cookie"][0].split(";")[0];
  const refreshed = await agent.post("/api/v1/auth/refresh").expect(200);
  assert.notEqual(refreshed.headers["set-cookie"][0].split(";")[0], cookie);
  await request(setup.app).post("/api/v1/auth/refresh").set("Cookie", cookie).expect(409);
  await agent.post("/api/v1/auth/logout").expect(200);
  await agent.get("/api/v1/auth/me").set("Authorization", `Bearer ${refreshed.body.data.accessToken}`).expect(401);
});

test("opening balances are not income", async () => {
  const make = (name, type, amount) => api.ok(api.post("/accounts", { name, type, openingBalance: rupees(amount), openingDate: todayKey }));
  ids.hdfc = (await make("HDFC", "bank", 50000)).id;
  ids.sbi = (await make("SBI", "bank", 30000)).id;
  ids.cash = (await make("Cash", "cash", 10000)).id;
  ids.upi = (await make("UPI", "upi", 5000)).id;
  const { totals: accountTotals } = await api.ok(api.get("/accounts"));
  assert.equal(accountTotals.liquid, rupees(95000));
  assert.equal((await totals()).income, 0);
});

test("income, expense and transfer", async () => {
  await api.ok(api.post("/transactions", { type: "income", amount: rupees(20000), account: ids.hdfc, category: "Salary", date: todayKey }));
  const expense = await api.ok(api.post("/transactions", { type: "expense", amount: rupees(2000), account: ids.cash, category: "Food", date: todayKey }));
  await api.ok(api.post("/accounts/transfer", { fromAccount: ids.hdfc, toAccount: ids.sbi, amount: rupees(5000), date: todayKey }));
  assert.equal(await balance(ids.hdfc), rupees(65000));
  assert.equal(await balance(ids.sbi), rupees(35000));
  let t = await totals();
  assert.equal(t.income, rupees(20000));
  assert.equal(t.expense, rupees(2000));

  await api.ok(api.put(`/transactions/${expense.id}`, { amount: rupees(1500), account: ids.cash, category: "Food", date: todayKey }));
  t = await totals();
  assert.equal(t.expense, rupees(1500));
  assert.equal(await balance(ids.cash), rupees(8500));
});

test("idempotency prevents duplicate transactions", async () => {
  const body = { type: "expense", amount: rupees(100), account: ids.upi, category: "Travel", date: todayKey };
  const first = await api.ok(api.post("/transactions", body, "dup-key"));
  const second = await api.ok(api.post("/transactions", body, "dup-key"));
  assert.equal(first.id, second.id);
  const [a, b] = await Promise.all([api.post("/transactions", body, "race-key"), api.post("/transactions", body, "race-key")]);
  assert.equal(a.body.data.id, b.body.data.id);
  assert.equal(await balance(ids.upi), rupees(4800));
});

test("failed operations roll back", async () => {
  const { Account } = await import("../models/Account.js");
  const { withTransaction } = await import("../utils/db.js");
  const { postEntry } = await import("../services/ledgerService.js");
  const account = await Account.findById(ids.hdfc);
  const ctx = { workspaceId: account.workspace, userId: account.createdBy };
  await assert.rejects(withTransaction(async (session) => {
    await postEntry(ctx, { type: "expense", direction: "out", amount: 1000, account: ids.hdfc, date: todayKey }, session);
    throw new Error("boom");
  }));
  assert.equal(await balance(ids.hdfc), rupees(65000));
  await api.post("/accounts/transfer", { fromAccount: ids.cash, toAccount: ids.sbi, amount: rupees(999999), date: todayKey }).expect(400);
  assert.equal(await balance(ids.sbi), rupees(35000));
});

test("bills create one expense per payment", async () => {
  const before = (await totals()).expense;
  const bill = await api.ok(api.post("/bills", { name: "Power", type: "electricity", amount: rupees(1000), dueDate: todayKey }));
  assert.equal((await totals()).expense, before);
  const partial = await api.ok(api.post(`/bills/${bill.id}/payments`, { amount: rupees(400), account: ids.sbi, date: todayKey }));
  assert.equal(partial.status, "partial");
  const paid = await api.ok(api.post(`/bills/${bill.id}/payments`, { amount: rupees(600), account: ids.sbi, date: todayKey }));
  assert.equal(paid.status, "paid");
  assert.equal((await totals()).expense, before + rupees(1000));
  await api.post(`/bills/${bill.id}/payments`, { amount: 1, account: ids.sbi, date: todayKey }).expect(400);
});

test("multiple borrowed loans, EMI and partial payments", async () => {
  const before = await totals();
  const create = (name, principal, rate, n) => api.ok(api.post("/loans", {
    type: "borrowed", name, partyName: "Bank", principal: rupees(principal), interestRate: rate, installments: n,
    startDate: offset(-30), firstEmiDate: todayKey, account: ids.hdfc, allowHoliday: true, maxHolidays: 1,
  }));
  const home = await create("Home", 1500000, 8.5, 180);
  const personal = await create("Personal", 200000, 12, 36);
  const vehicle = await create("Vehicle", 500000, 9, 60);
  Object.assign(ids, { home: home.id, personal: personal.id, vehicle: vehicle.id });
  assert.equal((await totals()).income, before.income);
  assert.equal(await balance(ids.hdfc), rupees(65000 + 2200000));

  const schedule = await api.ok(api.get(`/loans/${home.id}/schedule`));
  const emi = schedule.installments[0];
  const paid = await api.ok(api.post(`/emi/${emi.id}/payments`, { account: ids.sbi, date: todayKey }));
  assert.equal(paid.installment.status, "paid");
  assert.equal(paid.loan.remainingPrincipal, home.principal - emi.principalComponent);
  assert.equal(await balance(ids.sbi), rupees(34000) - emi.emiAmount);
  assert.equal((await totals()).expense, before.expense + emi.interestComponent);

  const pSchedule = await api.ok(api.get(`/loans/${personal.id}/schedule`));
  const pEmi = pSchedule.installments[0];
  const half = Math.floor(pEmi.emiAmount / 2);
  const part = await api.ok(api.post(`/emi/${pEmi.id}/partial-payments`, { amount: half, account: ids.hdfc, date: todayKey }));
  assert.equal(part.installment.status, "partial");
  const rest = await api.ok(api.post(`/emi/${pEmi.id}/payments`, { account: ids.hdfc, date: todayKey }));
  assert.equal(rest.installment.status, "paid");
  assert.equal(rest.loan.principalPaid, pEmi.principalComponent);

  const overview = await api.ok(api.get("/loans/overview"));
  assert.equal(overview.borrowed.activeCount, 3);
  assert.equal(overview.borrowed.originalAmount, rupees(2200000));
});

test("prepayment, recalculation, holiday and early closure", async () => {
  const loan = await api.ok(api.get(`/loans/${ids.home}`));
  const prepaid = await api.ok(api.post(`/loans/${ids.home}/prepayments`, { amount: rupees(100000), account: ids.hdfc, date: todayKey }));
  assert.equal(prepaid.loan.remainingPrincipal, loan.remainingPrincipal - rupees(100000));
  const schedule = await api.ok(api.get(`/loans/${ids.home}/schedule`));
  assert.equal(schedule.installments[0].status, "paid");
  assert.ok(schedule.installments.length < 180);

  await api.ok(api.post(`/loans/${ids.home}/recalculate`, { interestRate: 9, installments: 120 }));
  const old = await api.ok(api.get(`/loans/${ids.home}/schedule?version=1`));
  assert.equal(old.installments.length, 180);

  const holiday = await api.ok(api.post(`/loans/${ids.home}/holiday`, {}));
  assert.equal(holiday.holidaysUsed, 1);

  const quote = await api.ok(api.get(`/loans/${ids.vehicle}/closure?date=${todayKey}`));
  const closed = await api.ok(api.post(`/loans/${ids.vehicle}/closure`, { account: ids.hdfc, date: todayKey, expectedTotal: quote.total }));
  assert.equal(closed.loan.status, "closed");
  assert.equal(closed.loan.remainingPrincipal, 0);
});

test("lent loans record interest as income", async () => {
  const before = await totals();
  const loan = await api.ok(api.post("/loans", { type: "lent", name: "Friend", partyName: "Asha", partyType: "friend",
    principal: rupees(10000), interestRate: 12, installments: 2, startDate: offset(-30), firstEmiDate: todayKey, account: ids.hdfc }));
  assert.equal((await totals()).expense, before.expense);
  const { installments } = await api.ok(api.get(`/loans/${loan.id}/schedule`));
  const hdfcBefore = await balance(ids.hdfc);
  for (const emi of installments) await api.ok(api.post(`/emi/${emi.id}/payments`, { account: ids.hdfc, date: todayKey }));
  const done = await api.ok(api.get(`/loans/${loan.id}`));
  assert.equal(done.status, "completed");
  assert.equal((await totals()).income, before.income + done.interestPaid);
  assert.equal(await balance(ids.hdfc), hdfcBefore + done.totalPaid);
});

test("credit card purchase is an expense and payment is not", async () => {
  const card = await api.ok(api.post("/credit-cards", { name: "Card", institution: "HDFC", card: { creditLimit: rupees(50000) } }));
  const before = (await totals()).expense;
  await api.ok(api.post("/transactions", { type: "expense", amount: rupees(3000), account: card.id, category: "Shopping", paymentMethod: "credit_card", date: todayKey }));
  await api.ok(api.post(`/credit-cards/${card.id}/payments`, { amount: rupees(1000), account: ids.hdfc, date: todayKey }));
  await api.ok(api.post(`/credit-cards/${card.id}/payments`, { full: true, account: ids.hdfc, date: todayKey }));
  assert.equal((await totals()).expense, before + rupees(3000));
  assert.equal((await api.ok(api.get(`/credit-cards/${card.id}`))).card.outstanding, 0);
});

test("recurring rules do not duplicate and budgets alert", async () => {
  await api.ok(api.post("/budgets", { month: todayKey.slice(0, 7), category: "Internet", limit: rupees(500) }));
  await api.ok(api.post("/recurring", { name: "Wifi", kind: "expense", amount: rupees(800), category: "Internet", account: ids.hdfc, frequency: "monthly", startDate: todayKey }));
  await api.ok(api.post("/recurring/run", {}));
  const again = await api.ok(api.post("/recurring/run", {}));
  assert.equal(again.generated, 0);
  const list = await api.ok(api.get("/transactions?category=Internet"));
  assert.equal(list.total, 1);
  const notifications = await api.ok(api.get("/notifications"));
  assert.ok(notifications.items.some((n) => n.type === "budget"));
});

test("reports and exports", async () => {
  const report = await api.ok(api.get("/reports?range=this_month"));
  assert.equal(report.totals.netSavings, report.totals.income - report.totals.expense);
  assert.ok(report.emiPayments.length > 0);
  const pdf = await api.get("/reports/export/pdf?range=this_month").expect(200);
  assert.match(pdf.headers["content-type"], /pdf/);
  await api.get("/reports/export/xlsx?range=this_month").expect(200);
});

test("workspace isolation and roles", async () => {
  const other = await setup.createUser("other@example.com");
  const intruder = setup.apiClient(other.agent, other.token, api.workspaceId);
  await intruder.get("/accounts").expect(403);
  await other.get(`/accounts/${ids.hdfc}`).expect(404);
  await other.post("/transactions", { type: "income", amount: 100, account: ids.hdfc, category: "Salary", date: todayKey }).expect(404);
  assert.equal((await other.ok(other.get("/transactions"))).total, 0);

  await api.ok(api.post("/workspaces/current/invitations", { email: "other@example.com", role: "staff" }));
  const mail = [...setup.outbox].reverse().find((m) => m.to === "other@example.com");
  const token = mail.text.split("/invite/")[1];
  await other.ok(other.post("/workspaces/invitations/accept", { token }));
  await intruder.get("/accounts").expect(200);
  await intruder.post("/accounts", { name: "X", type: "cash" }).expect(403);
  await other.get("/admin/stats").expect(403);
});

test("missed EMIs become overdue with a single late fee", async () => {
  const loan = await api.ok(api.post("/loans", { type: "borrowed", name: "Late", partyName: "Bank", principal: rupees(1200), interestRate: 0,
    installments: 3, startDate: offset(-40), firstEmiDate: offset(-5), account: ids.hdfc, lateFee: rupees(50) }));
  await api.ok(api.get(`/loans/${loan.id}`));
  const { installments } = await api.ok(api.get(`/loans/${loan.id}/schedule`));
  assert.equal(installments[0].status, "overdue");
  assert.equal(installments[0].lateFee, rupees(50));
  assert.equal(installments[0].remainingAmount, rupees(450));
  const { sendReminders } = await import("../jobs/scheduler.js");
  await sendReminders();
  const notifications = await api.ok(api.get("/notifications"));
  assert.ok(notifications.items.some((n) => n.type === "emi"));
});

test("attachments are private to their workspace", async () => {
  const upload = await api.ok(api.post("/transactions/attachments").attach("file", Buffer.from("%PDF-1.4"), { filename: "r.pdf", contentType: "application/pdf" }));
  await api.get(`/transactions/attachments/${upload.fileName}`).expect(200);
  const other = await setup.createUser("third@example.com");
  await other.get(`/transactions/attachments/${upload.fileName}`).expect(404);
  const fs = await import("node:fs");
  const { UPLOAD_DIR } = await import("../middleware/upload.js");
  fs.rmSync(`${UPLOAD_DIR}/${upload.fileName}`);
});

test("password reset and change", async () => {
  const user = await setup.createUser("reset@example.com");
  const changed = await user.ok(user.post("/auth/change-password", { currentPassword: "Password123", newPassword: "Password456" }));
  assert.ok(changed.accessToken);
  await request(setup.app).post("/api/v1/auth/forgot-password").send({ email: "reset@example.com" }).expect(200);
  await request(setup.app).post("/api/v1/auth/reset-password").send({ email: "reset@example.com", otp: setup.latestCode("reset@example.com"), password: "Password789" }).expect(200);
  await user.get("/auth/me").expect(401);
  await request(setup.app).post("/api/v1/auth/login").send({ email: "reset@example.com", password: "Password789" }).expect(200);
});

test("ledger entries are immutable", async () => {
  const Transaction = mongoose.model("Transaction");
  await assert.rejects(Transaction.updateMany({}, { amount: 1 }));
});

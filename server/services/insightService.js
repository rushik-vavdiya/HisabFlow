import { Transaction } from "../models/Transaction.js";
import { Account } from "../models/Account.js";
import { Loan, Installment } from "../models/Loan.js";
import { Bill } from "../models/Bill.js";
import { Recurring } from "../models/Recurring.js";
import { Goal, Contact, Invoice } from "../models/Planning.js";
import { Party } from "../models/Lending.js";
import { addDays, addMonths, dayKey, diffDays, monthBounds, monthKey, occurrenceDate, today } from "../utils/dates.js";
import { formatMoney, sumPaise } from "../utils/money.js";
import { searchRegex } from "../utils/query.js";
import { summarizeAccounts } from "./accountService.js";
import { listBudgets, spendingByCategory } from "./budgetService.js";
import { OPEN_STATUSES } from "./loanService.js";
import { billingCycle } from "./creditCardService.js";
import { monthlyEquivalent } from "./emiCalculator.js";
import { periodTotals } from "./reportService.js";

const clamp = (value) => Math.max(0, Math.min(100, Math.round(value)));
const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

// Every dated money event between two dates
const collectEvents = async (workspace, from, to, { includeSettled = false } = {}) => {
  const open = includeSettled ? ["unpaid", "partial", "paid"] : ["unpaid", "partial"];
  const emiStatuses = includeSettled ? [...OPEN_STATUSES, "paid"] : OPEN_STATUSES;
  const [bills, emis, invoices, rules, cards, parties] = await Promise.all([
    Bill.find({ workspace, status: { $in: open }, dueDate: { $gte: from, $lte: to } }).lean(),
    Installment.find({ workspace, isCurrent: true, status: { $in: emiStatuses }, dueDate: { $gte: from, $lte: to } }).populate("loan", "name type status").lean(),
    Invoice.find({ workspace, status: { $in: open }, dueDate: { $gte: from, $lte: to } }).populate("contact", "name").lean(),
    Recurring.find({ workspace, isActive: true, kind: { $ne: "emi" }, nextRunDate: { $lte: to } }).populate("account", "type").lean(),
    Account.find({ workspace, type: "credit_card", isArchived: false, balance: { $lt: 0 } }).lean(),
    Party.find({ workspace, balance: { $ne: 0 }, dueDate: { $gte: from, $lte: to } }).select("-entries").lean(),
  ]);

  const events = [];
  const push = (event) => events.push({ ...event, date: dayKey(event.date) });
  for (const b of bills) {
    push({ id: `bill-${b._id}`, kind: "bill", name: b.name, date: b.dueDate, direction: "out", settled: b.status === "paid",
      amount: b.status === "paid" ? b.amount : b.amount - b.paidAmount, link: `/bills/${b._id}`, cardId: b.creditCard ? String(b.creditCard) : null });
  }
  for (const e of emis) {
    if (!e.loan || (e.loan.status !== "active" && e.status !== "paid")) continue;
    push({ id: `emi-${e._id}`, kind: "emi", name: `${e.loan.name} #${e.number}`, date: e.dueDate, direction: e.loan.type === "lent" ? "in" : "out",
      settled: e.status === "paid", amount: e.status === "paid" ? e.paidAmount : e.remainingAmount, link: `/loans/${e.loan._id}` });
  }
  for (const i of invoices) {
    push({ id: `invoice-${i._id}`, kind: "invoice", name: `${i.number} · ${i.contact?.name || ""}`, date: i.dueDate, direction: "in",
      settled: i.status === "paid", amount: i.status === "paid" ? i.total : i.total - i.paidAmount, link: `/invoices/${i._id}` });
  }
  for (const p of parties) {
    push({ id: `lending-${p._id}`, kind: "lending", name: p.name, date: p.dueDate, direction: p.balance > 0 ? "in" : "out",
      settled: false, amount: Math.abs(p.balance), link: `/lending/${p._id}` });
  }
  for (const rule of rules) {
    for (let index = rule.occurrences, guard = 0; guard < 2000; index += 1, guard += 1) {
      const date = index === rule.occurrences ? rule.nextRunDate : occurrenceDate(rule.startDate, rule.frequency, index, rule.customIntervalDays);
      if (date > to || (rule.endDate && date > rule.endDate)) break;
      if (date < from) continue;
      push({ id: `recurring-${rule._id}-${index}`, kind: "recurring", name: rule.name, date, direction: rule.kind === "income" ? "in" : "out",
        settled: false, amount: rule.amount, link: "/recurring", onCard: rule.account?.type === "credit_card" });
    }
  }
  for (const card of cards) {
    const { dueDate } = billingCycle(card.card);
    if (dueDate < from || dueDate > to) continue;
    if (bills.some((b) => String(b.creditCard) === String(card._id) && b.status !== "paid")) continue;
    push({ id: `card-${card._id}`, kind: "card", name: `${card.name} payment`, date: dueDate, direction: "out", settled: false, amount: -card.balance, link: "/credit-cards" });
  }
  return events.sort((a, b) => a.date.localeCompare(b.date));
};

export const getCalendar = async (ctx, month = monthKey(today())) => {
  const { from, to } = monthBounds(month);
  const [events, actual] = await Promise.all([
    collectEvents(ctx.workspaceId, from, to, { includeSettled: true }),
    Transaction.aggregate([
      { $match: { workspace: ctx.workspaceId, date: { $gte: from, $lte: to }, classification: { $in: ["income", "expense"] } } },
      { $group: { _id: { day: { $dateToString: { format: "%Y-%m-%d", date: "$date" } }, kind: "$classification" }, total: { $sum: "$signedAmount" } } },
    ]),
  ]);
  const days = {};
  for (const row of actual) {
    days[row._id.day] ||= { income: 0, expense: 0 };
    days[row._id.day][row._id.kind] = row.total;
  }
  const pending = events.filter((e) => !e.settled);
  return {
    month, events, actual: days,
    totals: {
      inflow: sumPaise(pending.filter((e) => e.direction === "in"), (e) => e.amount),
      outflow: sumPaise(pending.filter((e) => e.direction === "out"), (e) => e.amount),
    },
  };
};

// Projects liquid cash from scheduled events plus average everyday spending
const buildForecast = async (workspace, liquid, days, dailySpend) => {
  const now = today();
  const end = addDays(now, days);
  const events = (await collectEvents(workspace, addDays(now, -3650), end)).filter((e) => !e.onCard);
  const byDay = new Map();
  for (const event of events) {
    // Overdue outflows are assumed due today; overdue inflows are left out to stay conservative
    if (event.date < dayKey(now) && event.direction === "in") continue;
    const key = event.date < dayKey(now) ? dayKey(now) : event.date;
    const bucket = byDay.get(key) || { inflow: 0, outflow: 0 };
    bucket[event.direction === "in" ? "inflow" : "outflow"] += event.amount;
    byDay.set(key, bucket);
  }
  let balance = liquid;
  const series = [];
  for (let i = 0; i <= days; i += 1) {
    const date = dayKey(addDays(now, i));
    const { inflow = 0, outflow = 0 } = byDay.get(date) || {};
    const spend = i === 0 ? 0 : dailySpend;
    balance += inflow - outflow - spend;
    series.push({ date, balance, inflow, outflow: outflow + spend });
  }
  const lowest = series.reduce((min, p) => (p.balance < min.balance ? p : min), series[0]);
  return {
    days, series, lowest, closing: balance, dailySpend,
    inflow: sumPaise(series, (p) => p.inflow),
    outflow: sumPaise(series, (p) => p.outflow),
  };
};

export const getInsights = async (ctx, { days = 60 } = {}) => {
  const workspace = ctx.workspaceId;
  const now = today();
  const month = monthBounds(monthKey(now));
  const historyFrom = addMonths(month.from, -3);
  const historyTo = addDays(month.from, -1);

  const [accounts, loans, current, history, spending, pastSpending, budgets, goals, overdueBills, overdueEmis, invoices, everyday, payees] = await Promise.all([
    Account.find({ workspace, isArchived: false }),
    Loan.find({ workspace, status: "active", type: "borrowed" }).lean(),
    periodTotals(workspace, month.from, month.to),
    periodTotals(workspace, historyFrom, historyTo),
    spendingByCategory(workspace, month.from, month.to),
    spendingByCategory(workspace, historyFrom, historyTo),
    listBudgets(ctx, monthKey(now)),
    Goal.find({ workspace, status: "active" }).lean(),
    Bill.find({ workspace, status: { $in: ["unpaid", "partial"] }, dueDate: { $lt: now } }).lean(),
    Installment.find({ workspace, isCurrent: true, status: { $in: OPEN_STATUSES }, dueDate: { $lt: now } }).populate("loan", "type").lean(),
    Invoice.find({ workspace, status: { $in: ["unpaid", "partial"] } }).lean(),
    Transaction.aggregate([
      { $match: { workspace, type: "expense", date: { $gte: addDays(now, -90), $lte: now }, recurring: { $exists: false }, bill: { $exists: false }, loan: { $exists: false } } },
      { $group: { _id: null, total: { $sum: "$signedAmount" }, first: { $min: "$date" } } },
    ]),
    Transaction.aggregate([
      { $match: { workspace, classification: "expense", source: { $ne: "" }, date: { $gte: addDays(now, -90), $lte: now } } },
      { $group: { _id: "$source", total: { $sum: "$signedAmount" } } },
      { $match: { total: { $gt: 0 } } },
      { $sort: { total: -1 } },
      { $limit: 6 },
    ]),
  ]);

  const balances = summarizeAccounts(accounts);
  const hasHistory = history.income > 0 || history.expense > 0;
  const avgIncome = hasHistory ? Math.round(history.income / 3) : current.income;
  const avgExpense = hasHistory ? Math.round(history.expense / 3) : current.expense;
  const savingsRate = avgIncome > 0 ? pct(avgIncome - avgExpense, avgIncome) : 0;
  const runwayMonths = avgExpense > 0 ? Math.round((balances.liquid / avgExpense) * 10) / 10 : null;
  const monthlyEmi = sumPaise(loans, (l) => monthlyEquivalent(l.emiAmount, l.frequency, l.customIntervalDays));
  const debtRatio = avgIncome > 0 ? pct(monthlyEmi, avgIncome) : monthlyEmi > 0 ? 100 : 0;
  const cardLimit = sumPaise(accounts.filter((a) => a.type === "credit_card"), (a) => a.card?.creditLimit);
  const utilisation = pct(balances.creditCardDebt, cardLimit);
  const lateEmis = overdueEmis.filter((e) => e.loan?.type === "borrowed");
  const overdueCount = overdueBills.length + lateEmis.length;
  const exceeded = budgets.items.filter((b) => b.exceeded).length;

  const factors = [
    { key: "savings", label: "Savings rate", value: `${savingsRate}%`, score: clamp(avgIncome > 0 ? (savingsRate / 30) * 100 : 0), weight: 25, target: "Aim for 20–30%" },
    { key: "runway", label: "Emergency runway", value: runwayMonths === null ? "—" : `${runwayMonths} mo`, score: clamp(runwayMonths === null ? (balances.liquid > 0 ? 100 : 0) : (runwayMonths / 6) * 100), weight: 25, target: "Keep 6 months of expenses" },
    { key: "debt", label: "Debt to income", value: `${debtRatio}%`, score: clamp(100 - Math.max(0, debtRatio - 10) * 2.5), weight: 20, target: "Keep EMIs under 35% of income" },
    { key: "credit", label: "Card utilisation", value: `${utilisation}%`, score: clamp(100 - Math.max(0, utilisation - 10) * 1.5), weight: 10, target: "Stay under 30%" },
    { key: "discipline", label: "Payment discipline", value: `${overdueCount} overdue`, score: clamp(100 - overdueCount * 25 - exceeded * 10), weight: 20, target: "No overdue payments" },
  ];
  const score = clamp(factors.reduce((sum, f) => sum + f.score * f.weight, 0) / 100);
  const grade = score >= 80 ? "Excellent" : score >= 65 ? "Good" : score >= 45 ? "Fair" : "Needs attention";

  const dayOfMonth = diffDays(now, month.from) + 1;
  const monthLength = diffDays(month.to, month.from) + 1;
  const projectedSpend = Math.round((current.expense / dayOfMonth) * monthLength);

  const trends = spending.map((row) => {
    const average = Math.round((pastSpending.find((p) => p.category === row.category)?.total || 0) / 3);
    return { category: row.category, current: row.total, average, change: average > 0 ? pct(row.total - average, average) : null };
  }).slice(0, 8);

  const spendWindow = everyday[0] ? Math.max(30, diffDays(now, everyday[0].first) + 1) : 90;
  const dailySpend = everyday[0] ? Math.max(0, Math.round(everyday[0].total / spendWindow)) : 0;
  const forecast = await buildForecast(workspace, balances.liquid, days, dailySpend);

  const tips = [];
  const tip = (level, title, message, link) => tips.push({ level, title, message, link });
  if (overdueCount) tip("danger", `${overdueCount} overdue payment${overdueCount > 1 ? "s" : ""}`, "Clear overdue bills and EMIs to avoid late fees.", lateEmis.length ? "/emi?view=overdue" : "/bills");
  if (forecast.lowest.balance < 0) tip("danger", "Cash shortfall ahead", `Your balance could fall to ${formatMoney(forecast.lowest.balance)} on ${forecast.lowest.date}.`, "/calendar");
  const lateInvoices = invoices.filter((i) => i.dueDate < now);
  if (lateInvoices.length) tip("warn", "Overdue invoices", `${formatMoney(sumPaise(lateInvoices, (i) => i.total - i.paidAmount))} is waiting to be collected.`, "/invoices");
  if (exceeded) tip("warn", "Budgets exceeded", `${exceeded} budget${exceeded > 1 ? "s are" : " is"} over the limit this month.`, "/budgets");
  for (const t of trends.filter((t) => t.change !== null && t.change >= 30).slice(0, 2)) {
    tip("warn", `${t.category} spending is up ${t.change}%`, `${formatMoney(t.current)} this month against a ${formatMoney(t.average)} average.`, "/expenses");
  }
  if (utilisation > 30) tip("warn", "High card utilisation", `You are using ${utilisation}% of your credit limit.`, "/credit-cards");
  if (debtRatio > 35) tip("warn", "Heavy EMI load", `EMIs take ${debtRatio}% of your average monthly income.`, "/loans");
  if (runwayMonths !== null && runwayMonths < 3) tip("info", "Build an emergency fund", `Your cash covers about ${runwayMonths} months of spending.`, "/goals");
  if (!budgets.items.length && current.expense > 0) tip("info", "Set a monthly budget", "A budget helps you catch overspending early.", "/budgets");
  if (!goals.length) tip("info", "Create a savings goal", "Give your savings a target and a deadline.", "/goals");
  if (savingsRate >= 20) tip("good", "Healthy savings rate", `You keep about ${savingsRate}% of your income.`, "/reports");

  return {
    health: { score, grade, factors },
    metrics: { avgIncome, avgExpense, savingsRate, runwayMonths, monthlyEmi, debtRatio, utilisation, projectedSpend, currentSpend: current.expense, liquid: balances.liquid },
    trends,
    payees: payees.map((p) => ({ name: p._id, total: p.total })),
    forecast,
    tips,
  };
};

export const globalSearch = async (ctx, q) => {
  const workspace = ctx.workspaceId;
  const regex = searchRegex(q);
  const [accounts, transactions, bills, loans, invoices, contacts, goals, parties] = await Promise.all([
    Account.find({ workspace, isArchived: false, $or: [{ name: regex }, { institution: regex }] }).limit(5).lean(),
    Transaction.find({ workspace, isReversal: false, reversedBy: { $exists: false }, $or: [{ description: regex }, { category: regex }, { source: regex }, { tags: regex }, { referenceNumber: regex }] }).sort({ date: -1 }).limit(6).lean(),
    Bill.find({ workspace, $or: [{ name: regex }, { vendor: regex }] }).limit(5).lean(),
    Loan.find({ workspace, $or: [{ name: regex }, { partyName: regex }] }).limit(5).lean(),
    Invoice.find({ workspace, number: regex }).limit(5).lean(),
    Contact.find({ workspace, $or: [{ name: regex }, { email: regex }] }).limit(5).lean(),
    Goal.find({ workspace, name: regex }).limit(5).lean(),
    Party.find({ workspace, $or: [{ name: regex }, { phone: regex }] }).select("-entries").limit(5).lean(),
  ]);
  return [
    ...accounts.map((a) => ({ group: "Accounts", id: String(a._id), title: a.name, subtitle: a.institution || a.type, amount: a.balance, link: `/accounts/${a._id}` })),
    ...transactions.map((t) => ({ group: "Transactions", id: String(t._id), title: t.description || t.category, subtitle: `${dayKey(t.date)} · ${t.category}`, amount: t.amount, link: `/transactions?id=${t._id}` })),
    ...bills.map((b) => ({ group: "Bills", id: String(b._id), title: b.name, subtitle: dayKey(b.dueDate), amount: b.amount, link: `/bills/${b._id}` })),
    ...loans.map((l) => ({ group: "Loans", id: String(l._id), title: l.name, subtitle: l.partyName, amount: l.remainingPrincipal, link: `/loans/${l._id}` })),
    ...invoices.map((i) => ({ group: "Invoices", id: String(i._id), title: i.number, subtitle: dayKey(i.dueDate), amount: i.total, link: `/invoices/${i._id}` })),
    ...parties.map((p) => ({ group: "Lend & borrow", id: String(p._id), title: p.name, subtitle: p.balance > 0 ? "Owes you" : p.balance < 0 ? "You owe" : "Settled", amount: Math.abs(p.balance), link: `/lending/${p._id}` })),
    ...contacts.map((c) => ({ group: "Contacts", id: String(c._id), title: c.name, subtitle: c.kind, link: `/contacts?id=${c._id}` })),
    ...goals.map((g) => ({ group: "Goals", id: String(g._id), title: g.name, subtitle: "Savings goal", amount: g.savedAmount, link: "/goals" })),
  ];
};

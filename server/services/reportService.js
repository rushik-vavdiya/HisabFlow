import { Transaction } from "../models/Transaction.js";
import { Account } from "../models/Account.js";
import { Loan, Installment, LoanPayment } from "../models/Loan.js";
import { Bill } from "../models/Bill.js";
import { Goal, Invoice } from "../models/Planning.js";
import { Party } from "../models/Lending.js";
import { lendingTotals, presentParty } from "./lendingService.js";
import { addDays, addMonths, dayKey, diffDays, monthBounds, monthKey, resolveRange, today } from "../utils/dates.js";
import { sumPaise } from "../utils/money.js";
import { summarizeAccounts } from "./accountService.js";
import { spendingByCategory } from "./budgetService.js";
import { OPEN_STATUSES, refreshOverdue } from "./loanService.js";
import { presentBill } from "./billService.js";

const inRange = (workspace, from, to, extra = {}) => ({ workspace, date: { $gte: from, $lte: to }, ...extra });

const sumIf = (condition, field = "$signedAmount") => ({ $sum: { $cond: [condition, field, 0] } });

// Income, expense and interest totals for a period
export const periodTotals = async (workspace, from, to) => {
  const [row] = await Transaction.aggregate([
    { $match: inRange(workspace, from, to) },
    {
      $group: {
        _id: null,
        income: sumIf({ $eq: ["$classification", "income"] }),
        expense: sumIf({ $eq: ["$classification", "expense"] }),
        interestPaid: sumIf({ $eq: ["$type", "interest_payment"] }),
        interestReceived: sumIf({ $eq: ["$type", "interest_received"] }),
      },
    },
  ]);
  const totals = { income: row?.income || 0, expense: row?.expense || 0, interestPaid: row?.interestPaid || 0, interestReceived: row?.interestReceived || 0 };
  return { ...totals, netSavings: totals.income - totals.expense };
};

// Income and expense grouped by month or year
const groupedTotals = async (workspace, from, to, format) => {
  const rows = await Transaction.aggregate([
    { $match: inRange(workspace, from, to, { classification: { $in: ["income", "expense"] } }) },
    {
      $group: {
        _id: { $dateToString: { format, date: "$date" } },
        income: sumIf({ $eq: ["$classification", "income"] }),
        expense: sumIf({ $eq: ["$classification", "expense"] }),
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((row) => ({ period: row._id, income: row.income, expense: row.expense, netSavings: row.income - row.expense }));
};

// Fills months with no activity so charts stay continuous
const monthlySeries = async (workspace, from, to) => {
  const rows = await groupedTotals(workspace, from, to, "%Y-%m");
  const byMonth = new Map(rows.map((row) => [row.period, row]));
  const series = [];
  for (let cursor = monthBounds(monthKey(from)).from; cursor <= to && series.length < 120; cursor = addMonths(cursor, 1)) {
    const key = monthKey(cursor);
    series.push(byMonth.get(key) || { period: key, income: 0, expense: 0, netSavings: 0 });
  }
  return series;
};

// Money moving in and out of liquid accounts, excluding internal transfers
const cashFlow = async (workspace, from, to, accounts) => {
  const liquidIds = accounts.filter((a) => a.type !== "credit_card").map((a) => a._id);
  const format = diffDays(to, from) > 62 ? "%Y-%m" : "%Y-%m-%d";
  const rows = await Transaction.aggregate([
    { $match: inRange(workspace, from, to, { account: { $in: liquidIds }, type: { $nin: ["transfer", "opening_balance"] } }) },
    {
      $group: {
        _id: { $dateToString: { format, date: "$date" } },
        inflow: sumIf({ $eq: ["$direction", "in"] }, "$amount"),
        outflow: sumIf({ $eq: ["$direction", "out"] }, "$amount"),
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((row) => ({ period: row._id, inflow: row.inflow, outflow: row.outflow, net: row.inflow - row.outflow }));
};

const paymentMethodBreakdown = async (workspace, from, to) => {
  const rows = await Transaction.aggregate([
    { $match: inRange(workspace, from, to, { classification: { $in: ["income", "expense"] } }) },
    {
      $group: {
        _id: "$paymentMethod",
        income: sumIf({ $eq: ["$classification", "income"] }),
        expense: sumIf({ $eq: ["$classification", "expense"] }),
      },
    },
    { $sort: { expense: -1 } },
  ]);
  return rows.map((row) => ({ method: row._id, income: row.income, expense: row.expense }));
};

const loadBalances = async (workspace) => {
  const [accounts, loans, bills, invoices, parties] = await Promise.all([
    Account.find({ workspace, isArchived: false }).sort({ name: 1 }),
    Loan.find({ workspace }).sort({ createdAt: -1 }),
    Bill.find({ workspace, status: { $in: ["unpaid", "partial"] } }).sort({ dueDate: 1 }),
    Invoice.find({ workspace, status: { $in: ["unpaid", "partial"] } }).select("total paidAmount").lean(),
    Party.find({ workspace, balance: { $ne: 0 } }).select("-entries").sort({ dueDate: 1 }),
  ]);
  const receivables = sumPaise(invoices, (i) => i.total - i.paidAmount);
  const totals = summarizeAccounts(accounts);
  const { receive: peopleOwe, pay: owedToPeople } = lendingTotals(parties);
  const active = loans.filter((loan) => loan.status === "active");
  const borrowed = sumPaise(active.filter((l) => l.type === "borrowed"), (l) => l.remainingPrincipal);
  const lent = sumPaise(active.filter((l) => l.type === "lent"), (l) => l.remainingPrincipal);
  const unpaidBills = sumPaise(bills.filter((b) => b.type !== "credit_card"), (b) => b.amount - b.paidAmount);
  return {
    accounts, loans, bills, parties,
    balances: {
      ...totals,
      borrowedLoans: borrowed,
      lentLoans: lent,
      unpaidBills,
      receivables,
      peopleOwe,
      owedToPeople,
      totalAssets: totals.liquid + lent + receivables + peopleOwe,
      totalLiabilities: borrowed + totals.creditCardDebt + unpaidBills + owedToPeople,
      netWorth: totals.liquid + lent + receivables + peopleOwe - (borrowed + totals.creditCardDebt + unpaidBills + owedToPeople),
    },
  };
};

const openEmis = (workspace, dueDate, limit = 10) =>
  Installment.find({ workspace, isCurrent: true, status: { $in: OPEN_STATUSES }, dueDate })
    .sort({ dueDate: 1 })
    .limit(limit)
    .populate("loan", "name type");

export const getDashboard = async (ctx, query) => {
  const workspace = ctx.workspaceId;
  const { from, to } = resolveRange(query);
  const now = today();
  const trendFrom = addMonths(monthBounds(monthKey(to)).from, -5);
  const span = diffDays(to, from) + 1;
  const previousFrom = ["this_month", "last_month"].includes(query.range || "this_month") ? addMonths(from, -1) : addDays(from, -span);

  // Only the EMI lists depend on overdue marking, and only the cash flow depends on the accounts
  const overdueMarked = refreshOverdue({ workspace });
  const balancesLoaded = loadBalances(workspace);
  const [{ accounts, loans, bills, parties, balances }, flow, previous, goals, totals, monthly, categories, upcomingEmis, overdueEmis, recent] = await Promise.all([
    balancesLoaded,
    balancesLoaded.then((loaded) => cashFlow(workspace, from, to, loaded.accounts)),
    periodTotals(workspace, previousFrom, addDays(from, -1)),
    Goal.find({ workspace, status: "active" }).sort({ targetDate: 1 }).limit(4),
    periodTotals(workspace, from, to),
    monthlySeries(workspace, trendFrom, to),
    spendingByCategory(workspace, from, to),
    overdueMarked.then(() => openEmis(workspace, { $gte: now, $lte: addDays(now, 30) })),
    overdueMarked.then(() => openEmis(workspace, { $lt: now }, 50)),
    Transaction.find({ workspace }).sort({ date: -1, createdAt: -1 }).limit(8).populate("account toAccount", "name type"),
  ]);

  const presentedBills = bills.map(presentBill);
  const dated = parties.filter((p) => p.dueDate).map(presentParty);
  const lendingDue = (p) => ({ id: p.id, kind: p.balance > 0 ? "Collect" : "Pay back", name: p.name, dueDate: p.dueDate, amount: Math.abs(p.balance), link: `/lending/${p.id}` });
  const overdue = [
    ...overdueEmis.map((emi) => ({ id: String(emi._id), kind: "EMI", name: `${emi.loan?.name} #${emi.number}`, dueDate: emi.dueDate, amount: emi.remainingAmount, link: "/emi?view=overdue" })),
    ...dated.filter((p) => p.overdue).map(lendingDue),
    ...presentedBills.filter((b) => b.displayStatus === "overdue").map((b) => ({ id: b.id, kind: "Bill", name: b.name, dueDate: b.dueDate, amount: b.remainingAmount, link: `/bills/${b.id}` })),
  ].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  return {
    range: { from: dayKey(from), to: dayKey(to) },
    totals,
    previous,
    goals,
    accountCount: accounts.length,
    balances,
    charts: {
      monthly,
      cashFlow: flow,
      expenseCategories: categories,
      loanProgress: loans.filter((l) => l.status === "active").slice(0, 8).map((l) => ({ name: l.name, paid: l.principalPaid, remaining: l.remainingPrincipal })),
      accountDistribution: accounts.filter((a) => a.type !== "credit_card" && a.balance > 0).map((a) => ({ name: a.name, balance: a.balance })),
    },
    upcomingEmis,
    upcomingLending: dated.filter((p) => !p.overdue && new Date(p.dueDate) <= addDays(now, 30)).slice(0, 10).map(lendingDue),
    upcomingBills: presentedBills.filter((b) => b.displayStatus !== "overdue" && new Date(b.dueDate) <= addDays(now, 30)).slice(0, 10),
    overdue,
    recentTransactions: recent,
  };
};

const loanRow = (loan) => ({
  name: loan.name, party: loan.partyName, principal: loan.principal, outstanding: loan.remainingPrincipal,
  interestRate: loan.interestRate, interestPaid: loan.interestPaid, status: loan.status,
});

export const getReport = async (ctx, query) => {
  const workspace = ctx.workspaceId;
  const { from, to } = resolveRange(query);
  const yearStart = new Date(Date.UTC(to.getUTCFullYear(), 0, 1));
  const balancesLoaded = loadBalances(workspace);
  const [{ accounts, loans, bills, parties, balances }, totals, monthly, yearly, flow, categories, paymentMethods, emiPayments, yearToDate] = await Promise.all([
    balancesLoaded,
    periodTotals(workspace, from, to),
    monthlySeries(workspace, from, to),
    groupedTotals(workspace, new Date(0), to, "%Y"),
    balancesLoaded.then((loaded) => cashFlow(workspace, from, to, loaded.accounts)),
    spendingByCategory(workspace, from, to),
    paymentMethodBreakdown(workspace, from, to),
    LoanPayment.find({ workspace, date: { $gte: from, $lte: to } }).sort({ date: 1 }).populate("loan", "name type").populate("account", "name"),
    periodTotals(workspace, yearStart, to),
  ]);

  return {
    range: { from: dayKey(from), to: dayKey(to) },
    totals,
    balances,
    monthly,
    yearly,
    yearToDate,
    accounts: accounts.map((a) => ({ name: a.name, type: a.type, balance: a.balance })),
    cashFlow: flow,
    loanLiabilities: loans.filter((l) => l.type === "borrowed").map(loanRow),
    loanReceivables: loans.filter((l) => l.type === "lent").map(loanRow),
    emiPayments: emiPayments.map((p) => ({
      date: dayKey(p.date), loan: p.loan?.name, type: p.loan?.type, kind: p.kind, account: p.account?.name,
      amount: p.amount, principal: p.principal, interest: p.interest, lateFee: p.lateFee,
    })),
    lending: parties.map((p) => ({ name: p.name, position: p.balance > 0 ? "To collect" : "To pay", dueDate: p.dueDate ? dayKey(p.dueDate) : "", amount: Math.abs(p.balance) })),
    outstandingBills: bills.map((b) => ({ name: b.name, type: b.type, dueDate: dayKey(b.dueDate), amount: b.amount, remaining: b.amount - b.paidAmount, status: presentBill(b).displayStatus })),
    categorySpending: categories,
    paymentMethods,
  };
};

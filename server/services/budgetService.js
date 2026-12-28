import { Budget } from "../models/Budget.js";
import { Transaction } from "../models/Transaction.js";
import { apiError } from "../utils/api.js";
import { addMonths, monthBounds, monthKey, toDay, today } from "../utils/dates.js";
import { formatMoney, sumPaise } from "../utils/money.js";
import { audit } from "../utils/db.js";
import { notify } from "./notificationService.js";
import { logger } from "../config/logger.js";

// Expense totals per category for one month
export const spendingByCategory = async (workspaceId, from, to) => {
  const rows = await Transaction.aggregate([
    { $match: { workspace: workspaceId, classification: "expense", date: { $gte: from, $lte: to } } },
    { $group: { _id: "$category", total: { $sum: "$signedAmount" } } },
    { $match: { total: { $ne: 0 } } },
    { $sort: { total: -1 } },
  ]);
  return rows.map((row) => ({ category: row._id, total: row.total }));
};

const spentFor = (spending, category) =>
  category === "All" ? sumPaise(spending, (row) => row.total) : spending.find((row) => row.category === category)?.total || 0;

export const listBudgets = async (ctx, month = monthKey(today())) => {
  const { from, to } = monthBounds(month);
  const previous = monthBounds(monthKey(addMonths(from, -1)));
  const [budgets, spending, lastSpending] = await Promise.all([
    Budget.find({ workspace: ctx.workspaceId, month }).sort({ category: 1 }),
    spendingByCategory(ctx.workspaceId, from, to),
    spendingByCategory(ctx.workspaceId, previous.from, previous.to),
  ]);
  const items = budgets.map((budget) => {
    const spent = spentFor(spending, budget.category);
    return {
      ...budget.toJSON(),
      spent,
      remaining: budget.limit - spent,
      percentUsed: Math.round((spent / budget.limit) * 100),
      exceeded: spent > budget.limit,
      previousSpent: spentFor(lastSpending, budget.category),
    };
  });
  return { month, items, totalSpent: spentFor(spending, "All"), previousTotalSpent: spentFor(lastSpending, "All") };
};

export const saveBudget = async (ctx, data) => {
  const budget = await Budget.findOneAndUpdate(
    { workspace: ctx.workspaceId, month: data.month, category: data.category },
    { $set: { limit: data.limit, alertPercent: data.alertPercent }, $setOnInsert: { createdBy: ctx.userId } },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
  await audit(ctx, "budget.saved", "Budget", budget._id, data);
  await checkBudgets(ctx.workspaceId, `${data.month}-01`);
  return budget;
};

// Copies last month's budgets into categories that have none yet
export const copyPreviousBudgets = async (ctx, month) => {
  const previous = monthKey(addMonths(monthBounds(month).from, -1));
  const source = await Budget.find({ workspace: ctx.workspaceId, month: previous }).lean();
  if (!source.length) throw apiError(400, "There are no budgets in the previous month");
  let copied = 0;
  for (const budget of source) {
    const result = await Budget.updateOne(
      { workspace: ctx.workspaceId, month, category: budget.category },
      { $setOnInsert: { limit: budget.limit, alertPercent: budget.alertPercent, createdBy: ctx.userId } },
      { upsert: true }
    );
    copied += result.upsertedCount;
  }
  await audit(ctx, "budget.copied", "Budget", undefined, { from: previous, to: month, copied });
  await checkBudgets(ctx.workspaceId, `${month}-01`);
  return { copied };
};

export const deleteBudget = async (ctx, id) => {
  const budget = await Budget.findOneAndDelete({ _id: id, workspace: ctx.workspaceId });
  if (!budget) throw apiError(404, "Budget not found");
  await audit(ctx, "budget.deleted", "Budget", budget._id, { category: budget.category, month: budget.month });
  return { id };
};

// Budget versus actual for the last six months
export const budgetHistory = async (ctx) => {
  const current = monthBounds(monthKey(today())).from;
  const months = Array.from({ length: 6 }, (_, i) => monthKey(addMonths(current, -i)));
  return Promise.all(months.map(async (month) => {
    const { items, totalSpent } = await listBudgets(ctx, month);
    const overall = items.find((item) => item.category === "All");
    const limit = overall ? overall.limit : sumPaise(items, (item) => item.limit);
    return { month, limit, spent: totalSpent, exceededCount: items.filter((item) => item.exceeded).length };
  }));
};

// Sends alerts when spending nears or passes a budget
export const checkBudgets = async (workspaceId, date) => {
  try {
    const month = monthKey(toDay(date));
    const budgets = await Budget.find({ workspace: workspaceId, month });
    if (!budgets.length) return;
    const { from, to } = monthBounds(month);
    const spending = await spendingByCategory(workspaceId, from, to);
    for (const budget of budgets) {
      const spent = spentFor(spending, budget.category);
      const exceeded = spent > budget.limit;
      if (!exceeded && spent * 100 < budget.limit * budget.alertPercent) continue;
      await notify(workspaceId, {
        type: "budget",
        title: exceeded ? `${budget.category} budget exceeded` : `${budget.category} budget nearly used`,
        message: `Spent ${formatMoney(spent)} of ${formatMoney(budget.limit)} for ${month}.`,
        link: "/budgets",
        dedupeKey: `budget:${budget._id}:${budget.limit}:${exceeded ? "over" : "near"}`,
        email: exceeded,
      });
    }
  } catch (error) {
    logger.warn(`Budget check failed: ${error.message}`);
  }
};

import { Plan, Subscription, SubscriptionPayment } from "../models/Subscription.js";
import { Account } from "../models/Account.js";
import { Loan } from "../models/Loan.js";
import { Bill } from "../models/Bill.js";
import { Transaction } from "../models/Transaction.js";
import { Workspace } from "../models/Workspace.js";
import { DEFAULT_PLANS, PLAN_FEATURES } from "../config/constants.js";
import { apiError } from "../utils/api.js";
import { addMonths, monthBounds, monthKey, today } from "../utils/dates.js";
import { audit, createOne, runFinancial, withTransaction } from "../utils/db.js";
import { getGateway } from "./paymentGateway.js";
import { logger } from "../config/logger.js";

// Inserts the default plans if they do not exist yet
export const seedPlans = async () => {
  for (const plan of DEFAULT_PLANS) {
    await Plan.updateOne({ code: plan.code }, { $setOnInsert: plan }, { upsert: true });
    // Fill in yearly pricing and feature access on plans created before they existed
    const { description, yearlyPrice, access, features } = plan;
    await Plan.collection.updateOne({ code: plan.code, access: { $exists: false } }, { $set: { description, yearlyPrice, access, features } });
  }
};

export const priceFor = (plan, cycle) => (cycle === "yearly" ? plan.yearlyPrice || plan.price * 12 : plan.price);
const periodEnd = (start, plan, cycle) => (plan.price === 0 ? null : addMonths(start, cycle === "yearly" ? 12 : 1));

export const createFreeSubscription = async (workspaceId, session) => {
  const plan = await Plan.findOne({ code: "free" }).session(session);
  return createOne(Subscription, { workspace: workspaceId, plan: plan._id }, session);
};

// Returns the workspace subscription, falling back to Free when expired
export const getSubscription = async (workspaceId, session) => {
  let subscription = await Subscription.findOne({ workspace: workspaceId }).populate("plan").session(session || null);
  if (!subscription) {
    await createFreeSubscription(workspaceId, session);
    subscription = await Subscription.findOne({ workspace: workspaceId }).populate("plan").session(session || null);
  }
  if (subscription.currentPeriodEnd && subscription.currentPeriodEnd < new Date()) {
    const free = await Plan.findOne({ code: "free" }).session(session || null);
    subscription.plan = free;
    subscription.billingCycle = "monthly";
    subscription.status = "active";
    subscription.currentPeriodStart = new Date();
    subscription.currentPeriodEnd = null;
    await subscription.save({ session });
  }
  return subscription;
};

const counters = {
  accounts: (workspace, session) => Account.countDocuments({ workspace, isArchived: false }).session(session || null),
  loans: (workspace, session) => Loan.countDocuments({ workspace, status: "active" }).session(session || null),
  bills: (workspace, session) => Bill.countDocuments({ workspace, status: { $in: ["unpaid", "partial"] } }).session(session || null),
  transactionsPerMonth: (workspace, session) => {
    const { from, to } = monthBounds(monthKey(today()));
    return Transaction.countDocuments({ workspace, date: { $gte: from, $lte: to } }).session(session || null);
  },
  members: async (workspace, session) => {
    const doc = await Workspace.findById(workspace).session(session || null);
    return doc.members.length + doc.invitations.filter((invite) => invite.expiresAt > new Date()).length;
  },
};

// Throws when a workspace has reached a plan limit
export const enforceLimit = async (workspaceId, resource, session) => {
  const subscription = await getSubscription(workspaceId, session);
  const limit = subscription.plan.limits[resource];
  const used = await counters[resource](workspaceId, session);
  if (used >= limit) {
    throw apiError(402, `Your ${subscription.plan.name} plan allows ${limit} ${resource}. Upgrade to add more.`, { code: "PLAN_LIMIT" });
  }
};

// Throws when the workspace plan does not include a feature
export const enforceFeature = async (workspaceId, feature) => {
  const { plan } = await getSubscription(workspaceId);
  if (!plan.access?.includes(feature)) {
    throw apiError(402, `${PLAN_FEATURES[feature]} is not included in your ${plan.name} plan. Upgrade to use it.`, { code: "PLAN_FEATURE" });
  }
};

export const getUsage = async (workspaceId) => {
  const entries = await Promise.all(Object.entries(counters).map(async ([key, count]) => [key, await count(workspaceId)]));
  return Object.fromEntries(entries);
};

// Active plans, kept in memory for a minute and shared by requests that arrive together.
// Admin edits clear it, which also drops a query that started before the edit.
const PLANS_TTL = 60000;
let plansCache = null;
export const clearPlansCache = () => {
  plansCache = null;
};
export const listPlans = () => {
  if (plansCache && Date.now() - plansCache.at < PLANS_TTL) return plansCache.rows;
  const entry = { at: Date.now(), rows: Plan.find({ isActive: true }).sort({ price: 1 }).exec() };
  plansCache = entry;
  entry.rows.catch(() => { if (plansCache === entry) plansCache = null; });
  return entry.rows;
};

export const getSubscriptionOverview = async (ctx) => {
  const subscription = await getSubscription(ctx.workspaceId);
  const [usage, payments, plans] = await Promise.all([
    getUsage(ctx.workspaceId),
    SubscriptionPayment.find({ workspace: ctx.workspaceId }).populate("plan", "name").sort({ createdAt: -1 }).limit(50),
    listPlans(),
  ]);
  return { subscription, usage, payments, plans, features: PLAN_FEATURES, gateway: getGateway().name };
};

// Charges the gateway and activates a plan
const activatePlan = async (workspaceId, plan, { kind, userId, start, cycle }, session) => {
  const billingCycle = plan.price === 0 ? "monthly" : cycle || "monthly";
  if (plan.price > 0) {
    const gateway = getGateway();
    const amount = priceFor(plan, billingCycle);
    const { reference } = await gateway.charge({ amount, workspaceId, planCode: plan.code });
    await createOne(SubscriptionPayment, { workspace: workspaceId, plan: plan._id, amount, billingCycle, status: "paid", gateway: gateway.name, gatewayReference: reference, kind, paidBy: userId }, session);
  }
  return Subscription.findOneAndUpdate(
    { workspace: workspaceId },
    { plan: plan._id, billingCycle, status: "active", currentPeriodStart: start, currentPeriodEnd: periodEnd(start, plan, billingCycle), autoRenew: true },
    { returnDocument: "after", upsert: true, session }
  ).populate("plan");
};

export const changePlan = (ctx, planCode, billingCycle = "monthly") =>
  runFinancial(ctx, "subscription.change", async (session) => {
    const plan = await Plan.findOne({ code: planCode, isActive: true }).session(session);
    if (!plan) throw apiError(404, "Plan not found");
    const current = await getSubscription(ctx.workspaceId, session);
    const cycle = plan.price === 0 ? "monthly" : billingCycle;
    if (current.plan.code === plan.code && current.status === "active" && (current.billingCycle || "monthly") === cycle) throw apiError(400, "You are already on this plan");
    const subscription = await activatePlan(ctx.workspaceId, plan, { kind: "purchase", userId: ctx.userId, start: new Date(), cycle }, session);
    await audit(ctx, "subscription.changed", "Subscription", subscription._id, { plan: plan.code, billingCycle: cycle }, session);
    return subscription;
  });

export const renewSubscription = (ctx) =>
  runFinancial(ctx, "subscription.renew", async (session) => {
    const current = await getSubscription(ctx.workspaceId, session);
    if (current.plan.price === 0) throw apiError(400, "The Free plan does not need renewal");
    const start = current.currentPeriodEnd > new Date() ? current.currentPeriodEnd : new Date();
    return activatePlan(ctx.workspaceId, current.plan, { kind: "renewal", userId: ctx.userId, start, cycle: current.billingCycle }, session);
  });

export const cancelSubscription = async (ctx) => {
  const subscription = await getSubscription(ctx.workspaceId);
  if (subscription.plan.price === 0) throw apiError(400, "The Free plan cannot be cancelled");
  subscription.status = "cancelled";
  subscription.autoRenew = false;
  await subscription.save();
  await audit(ctx, "subscription.cancelled", "Subscription", subscription._id);
  return subscription;
};

// Renews or expires subscriptions whose period has ended
export const processRenewals = async () => {
  const due = await Subscription.find({ currentPeriodEnd: { $lte: new Date() } }).populate("plan");
  for (const subscription of due) {
    try {
      if (subscription.autoRenew && subscription.status === "active") {
        await withTransaction((session) =>
          activatePlan(subscription.workspace, subscription.plan, { kind: "renewal", start: new Date(), cycle: subscription.billingCycle }, session)
        );
      } else {
        await getSubscription(subscription.workspace);
      }
    } catch (error) {
      logger.warn(`Subscription renewal failed for ${subscription.workspace}: ${error.message}`);
      await getSubscription(subscription.workspace);
    }
  }
};

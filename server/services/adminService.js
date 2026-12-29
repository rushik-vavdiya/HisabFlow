import { User } from "../models/User.js";
import { Workspace } from "../models/Workspace.js";
import { Plan, Subscription, SubscriptionPayment } from "../models/Subscription.js";
import { ContactMessage } from "../models/ContactMessage.js";
import { apiError } from "../utils/api.js";
import { addMonths } from "../utils/dates.js";
import { paginate, searchRegex } from "../utils/query.js";
import { deleteAllSessions } from "./tokenService.js";
import { clearPlansCache } from "./subscriptionService.js";

export const listMessages = (query) => paginate(ContactMessage, {}, { ...query, sort: { createdAt: -1 } });
export const updateMessage = async (id, isResolved) => {
  const message = await ContactMessage.findByIdAndUpdate(id, { isResolved }, { returnDocument: "after" });
  if (!message) throw apiError(404, "Message not found");
  return message;
};

export const getStats = async () => {
  const [users, activeUsers, workspaces, byPlan, revenue] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isActive: true }),
    Workspace.countDocuments(),
    Subscription.aggregate([
      { $group: { _id: "$plan", count: { $sum: 1 } } },
      { $lookup: { from: "plans", localField: "_id", foreignField: "_id", as: "plan" } },
      { $project: { _id: 0, plan: { $first: "$plan.name" }, count: 1 } },
    ]),
    SubscriptionPayment.aggregate([{ $match: { status: "paid" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
  ]);
  return { users, activeUsers, workspaces, byPlan, revenue: revenue[0]?.total || 0 };
};

export const listUsers = (query) => {
  const filter = query.search ? { $or: [{ name: searchRegex(query.search) }, { email: searchRegex(query.search) }] } : {};
  return paginate(User, filter, query);
};

export const updateUser = async (adminId, userId, data) => {
  if (String(adminId) === userId) throw apiError(400, "You cannot change your own account here");
  const user = await User.findById(userId);
  if (!user) throw apiError(404, "User not found");
  Object.assign(user, data);
  await user.save();
  await deleteAllSessions(user._id);
  return user;
};

export const listWorkspaces = (query) =>
  paginate(Workspace, query.search ? { name: searchRegex(query.search) } : {}, query, [{ path: "owner", select: "name email" }])
    .then((result) => ({
      ...result,
      items: result.items.map((w) => ({ id: String(w._id), name: w.name, type: w.type, owner: w.owner, members: w.members.length, isActive: w.isActive, createdAt: w.createdAt })),
    }));

export const setWorkspaceStatus = async (id, isActive) => {
  const workspace = await Workspace.findByIdAndUpdate(id, { isActive }, { returnDocument: "after" });
  if (!workspace) throw apiError(404, "Workspace not found");
  return { id, isActive: workspace.isActive };
};

export const listPlans = () => Plan.find().sort({ price: 1 });
const checkPricing = ({ price, yearlyPrice }) => {
  if (price === 0 && yearlyPrice > 0) throw apiError(400, "A free plan cannot have a yearly price");
  if (price > 0 && yearlyPrice > 0 && (yearlyPrice < price || yearlyPrice > price * 12)) throw apiError(400, "Yearly price must be between one and twelve months of the monthly price");
};

export const createPlan = async (data) => {
  checkPricing(data);
  const plan = await Plan.create(data);
  clearPlansCache();
  return plan;
};

export const updatePlan = async (id, data) => {
  const plan = await Plan.findById(id);
  if (!plan) throw apiError(404, "Plan not found");
  if (plan.code === "free" && (data.isActive === false || data.price > 0)) throw apiError(400, "The Free plan must stay active and free");
  const { limits, ...fields } = data;
  Object.assign(plan, fields);
  checkPricing(plan);
  if (limits) plan.limits = { ...plan.limits.toObject(), ...limits };
  await plan.save();
  clearPlansCache();
  return plan;
};

export const listSubscriptions = (query) =>
  paginate(Subscription, {}, query, [{ path: "workspace", select: "name" }, { path: "plan", select: "name code price yearlyPrice" }]);

export const updateSubscription = async (id, { planCode, billingCycle, status }) => {
  const subscription = await Subscription.findById(id);
  if (!subscription) throw apiError(404, "Subscription not found");
  if (planCode || billingCycle) {
    const plan = planCode ? await Plan.findOne({ code: planCode }) : await Plan.findById(subscription.plan);
    if (!plan) throw apiError(404, "Plan not found");
    const cycle = plan.price === 0 ? "monthly" : billingCycle || subscription.billingCycle || "monthly";
    subscription.plan = plan._id;
    subscription.billingCycle = cycle;
    subscription.currentPeriodStart = new Date();
    subscription.currentPeriodEnd = plan.price === 0 ? null : addMonths(new Date(), cycle === "yearly" ? 12 : 1);
    subscription.status = "active";
  }
  if (status) {
    subscription.status = status;
    subscription.autoRenew = status === "active";
    if (status === "expired") subscription.currentPeriodEnd = new Date();
  }
  await subscription.save();
  return subscription.populate("plan", "name code price");
};

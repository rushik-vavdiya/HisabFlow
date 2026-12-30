import { Account } from "../models/Account.js";
import { Workspace } from "../models/Workspace.js";
import { summarizeAccounts } from "./accountService.js";
import { notify } from "./notificationService.js";
import { formatMoney } from "../utils/money.js";
import { logger } from "../config/logger.js";

// Alerts each time the total of bank, cash and wallets falls by the chosen step.
// The drop is measured from the highest balance seen since the last alert.
export const checkBalance = async (workspaceId) => {
  try {
    const workspace = await Workspace.findById(workspaceId).select("balanceAlertStep balanceAlertMark").lean();
    const step = workspace?.balanceAlertStep;
    if (!step) return;
    const total = summarizeAccounts(await Account.find({ workspace: workspaceId, isArchived: false })).liquid;
    const mark = workspace.balanceAlertMark;
    const known = typeof mark === "number";
    if (known && total <= mark && mark - total < step) return;
    // Matching the old mark means only one of two saves arriving together raises the alert
    const claimed = await Workspace.updateOne({ _id: workspaceId, balanceAlertMark: known ? mark : null }, { balanceAlertMark: total });
    if (!known || total > mark || !claimed.modifiedCount) return;
    await notify(workspaceId, {
      type: "system",
      link: "/accounts",
      title: `Balance down by ${formatMoney(mark - total)}`,
      message: `Your total balance is now ${formatMoney(total)}.`,
      dedupeKey: `balance:${Date.now()}`,
    });
  } catch (error) {
    logger.warn(`Balance check failed: ${error.message}`);
  }
};

// Runs the check after any successful save, without making the save wait
export const watchBalance = (req, res, next) => {
  if (req.method !== "GET") {
    res.on("finish", () => {
      if (res.statusCode < 400) checkBalance(req.workspace._id);
    });
  }
  next();
};

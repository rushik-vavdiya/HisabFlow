import { Account } from "../models/Account.js";
import { Transaction } from "../models/Transaction.js";
import { Attachment } from "../models/Attachment.js";
import { TRANSACTION_TYPES } from "../config/constants.js";
import { apiError } from "../utils/api.js";
import { createOne } from "../utils/db.js";
import { toDay } from "../utils/dates.js";

// Loads an account that belongs to this workspace
export const findAccount = async (workspaceId, accountId, session) => {
  const account = await Account.findOne({ _id: accountId, workspace: workspaceId }).session(session || null);
  if (!account) throw apiError(404, "Account not found");
  return account;
};

// Resolves an uploaded file owned by this workspace
export const findAttachment = async (workspaceId, attachmentId, session) => {
  if (!attachmentId) return undefined;
  const file = await Attachment.findOne({ _id: attachmentId, workspace: workspaceId }).session(session || null);
  if (!file) throw apiError(404, "Attachment not found");
  return { fileName: file.fileName, originalName: file.originalName, mimeType: file.mimeType, size: file.size };
};

// Applies a signed change to an account balance and enforces limits
const moveBalance = async (account, delta, session, { allowOverdraft = false } = {}) => {
  if (account.isArchived) throw apiError(400, `${account.name} is archived`);
  const next = account.balance + delta;
  if (!allowOverdraft && delta < 0) {
    if (account.type === "credit_card") {
      if (-next > account.card.creditLimit) throw apiError(400, `${account.name} does not have enough available credit`);
    } else if (next < 0) {
      throw apiError(400, `Insufficient balance in ${account.name}`);
    }
  }
  account.balance = next;
  await account.save({ session });
};

// Posts one immutable ledger entry and updates the linked account balances
export const postEntry = async (ctx, entry, session) => {
  const { type, direction, amount, account, toAccount, allowOverdraft, ...rest } = entry;
  if (!Number.isSafeInteger(amount) || amount <= 0) throw apiError(400, "Invalid transaction amount");

  const source = await findAccount(ctx.workspaceId, account, session);
  const delta = direction === "in" ? amount : -amount;
  await moveBalance(source, delta, session, { allowOverdraft });

  if (toAccount) {
    const target = await findAccount(ctx.workspaceId, toAccount, session);
    await moveBalance(target, -delta, session, { allowOverdraft });
  }

  return createOne(Transaction, {
    ...rest,
    workspace: ctx.workspaceId,
    type,
    classification: TRANSACTION_TYPES[type],
    direction,
    amount,
    signedAmount: rest.isReversal ? -amount : amount,
    account: source._id,
    toAccount,
    date: toDay(rest.date),
    createdBy: ctx.userId,
  }, session);
};

// Cancels an entry by posting its opposite
export const reverseEntry = async (ctx, original, reason, session) => {
  if (original.isReversal || original.reversedBy) throw apiError(400, "This transaction is already reversed");
  const reversal = await postEntry(ctx, {
    type: original.type,
    direction: original.direction === "in" ? "out" : "in",
    amount: original.amount,
    account: original.account,
    toAccount: original.toAccount,
    category: original.category,
    subcategory: original.subcategory,
    source: original.source,
    paymentMethod: original.paymentMethod,
    date: original.date,
    description: `Reversal: ${reason || original.description || original.category}`,
    referenceNumber: original.referenceNumber,
    tags: [...(original.tags || [])],
    isReversal: true,
    reversalOf: original._id,
  }, session);
  original.reversedBy = reversal._id;
  await original.save({ session });
  return reversal;
};

// Default payment method for an account type
export const methodForAccount = (account) =>
  ({ bank: "bank_transfer", cash: "cash", upi: "upi", wallet: "wallet", credit_card: "credit_card" })[account.type];

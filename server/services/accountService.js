import { Account } from "../models/Account.js";
import { Transaction } from "../models/Transaction.js";
import { apiError } from "../utils/api.js";
import { audit, createOne, runFinancial } from "../utils/db.js";
import { toDay, today } from "../utils/dates.js";
import { sumPaise } from "../utils/money.js";
import { findAccount, postEntry, methodForAccount } from "./ledgerService.js";
import { enforceLimit } from "./subscriptionService.js";

// Adds derived credit card figures to an account
export const presentAccount = (account) => {
  const data = account.toJSON();
  if (account.type === "credit_card") {
    data.outstanding = Math.max(0, -account.balance);
    data.availableLimit = account.card.creditLimit - data.outstanding;
  }
  return data;
};

// Totals by account group; credit cards are kept out of liquid money
export const summarizeAccounts = (accounts) => {
  const total = (types) => sumPaise(accounts.filter((a) => types.includes(a.type)), (a) => a.balance);
  const bank = total(["bank"]);
  const cash = total(["cash"]);
  const wallet = total(["upi", "wallet"]);
  const creditCardDebt = sumPaise(accounts.filter((a) => a.type === "credit_card"), (a) => Math.max(0, -a.balance));
  return { bank, cash, wallet, liquid: bank + cash + wallet, creditCardDebt };
};

export const listAccounts = async (ctx, { includeArchived } = {}) => {
  const filter = { workspace: ctx.workspaceId, ...(includeArchived ? {} : { isArchived: false }) };
  const accounts = await Account.find(filter).sort({ type: 1, name: 1 });
  return { items: accounts.map(presentAccount), totals: summarizeAccounts(accounts.filter((a) => !a.isArchived)) };
};

export const getAccount = async (ctx, id) => presentAccount(await findAccount(ctx.workspaceId, id));

// Creates an account and records its opening balance as an equity entry
export const createAccount = (ctx, data) =>
  runFinancial(ctx, "account.create", async (session) => {
    await enforceLimit(ctx.workspaceId, "accounts", session);
    const { openingBalance = 0, openingDate, ...fields } = data;
    const isCard = fields.type === "credit_card";
    const signedOpening = isCard ? -openingBalance : openingBalance;
    const account = await createOne(Account, {
      ...fields,
      card: isCard ? fields.card : undefined,
      workspace: ctx.workspaceId,
      openingBalance: signedOpening,
      balance: 0,
      createdBy: ctx.userId,
    }, session);

    if (openingBalance > 0) {
      await postEntry(ctx, {
        type: "opening_balance",
        direction: isCard ? "out" : "in",
        amount: openingBalance,
        account: account._id,
        category: "Opening balance",
        paymentMethod: methodForAccount(account),
        date: openingDate || today(),
        description: "Opening balance",
      }, session);
    }
    await audit(ctx, "account.created", "Account", account._id, { name: account.name }, session);
    return presentAccount(await findAccount(ctx.workspaceId, account._id, session));
  });

// Updates descriptive fields only; balances change through the ledger
export const updateAccount = async (ctx, id, data) => {
  const account = await findAccount(ctx.workspaceId, id);
  const { card, ...fields } = data;
  if (fields.isArchived && account.balance !== 0) throw apiError(400, "Bring the balance to zero before archiving");
  Object.assign(account, fields);
  if (card && account.type === "credit_card") {
    if (card.creditLimit !== undefined && card.creditLimit < -account.balance) throw apiError(400, "Credit limit is below the outstanding amount");
    account.card = { ...account.card.toObject(), ...card };
  }
  await account.save();
  await audit(ctx, "account.updated", "Account", account._id, data);
  return presentAccount(account);
};

// Deposit or withdrawal. By default these are owner capital movements, not income or expense.
export const moveFunds = (ctx, id, kind, data) =>
  runFinancial(ctx, `account.${kind}`, async (session) => {
    const account = await findAccount(ctx.workspaceId, id, session);
    if (account.type === "credit_card") throw apiError(400, "Use expenses or card payments for credit cards");
    const isDeposit = kind === "deposit";
    const type = data.treatAsIncomeOrExpense ? (isDeposit ? "income" : "expense") : kind;
    return postEntry(ctx, {
      type,
      direction: isDeposit ? "in" : "out",
      amount: data.amount,
      account: account._id,
      category: data.category || (isDeposit ? "Deposit" : "Withdrawal"),
      paymentMethod: data.paymentMethod || methodForAccount(account),
      date: data.date,
      description: data.description || (isDeposit ? "Deposit" : "Withdrawal"),
      referenceNumber: data.referenceNumber,
    }, session);
  });

// Moves money between two accounts without touching income or expenses
export const transferFunds = (ctx, data) =>
  runFinancial(ctx, "account.transfer", async (session) => {
    if (data.fromAccount === data.toAccount) throw apiError(400, "Choose two different accounts");
    const from = await findAccount(ctx.workspaceId, data.fromAccount, session);
    const to = await findAccount(ctx.workspaceId, data.toAccount, session);
    if (from.type === "credit_card" || to.type === "credit_card") throw apiError(400, "Use credit card payments for cards");
    return postEntry(ctx, {
      type: "transfer",
      direction: "out",
      amount: data.amount,
      account: from._id,
      toAccount: to._id,
      category: "Transfer",
      paymentMethod: data.paymentMethod || methodForAccount(from),
      date: data.date,
      description: data.description || `Transfer to ${to.name}`,
      referenceNumber: data.referenceNumber,
    }, session);
  });

// Signed effect of a transaction on one account
export const effectOn = (transaction, accountId) => {
  const delta = transaction.direction === "in" ? transaction.amount : -transaction.amount;
  return String(transaction.account?._id || transaction.account) === String(accountId) ? delta : -delta;
};

// Builds an account statement with a running balance
export const getStatement = async (ctx, id, { from, to }) => {
  const account = await findAccount(ctx.workspaceId, id);
  const start = from ? toDay(from) : new Date(0);
  const end = to ? toDay(to) : new Date("9999-12-31");
  const base = { workspace: ctx.workspaceId, $or: [{ account: account._id }, { toAccount: account._id }] };

  const before = await Transaction.find({ ...base, date: { $lt: start } }).select("account direction amount").lean();
  let running = sumPaise(before, (t) => effectOn(t, account._id));
  const openingBalance = running;

  const entries = await Transaction.find({ ...base, date: { $gte: start, $lte: end } })
    .sort({ date: 1, createdAt: 1 })
    .populate("account toAccount", "name type");
  const rows = entries.map((entry) => {
    const change = effectOn(entry, account._id);
    running += change;
    return { ...entry.toJSON(), change, runningBalance: running };
  });
  return { account: presentAccount(account), from: start, to: end, openingBalance, closingBalance: running, rows };
};

// Compares the bank statement with the books and posts an adjustment if needed
export const reconcileAccount = (ctx, id, data) =>
  runFinancial(ctx, "account.reconcile", async (session) => {
    const account = await findAccount(ctx.workspaceId, id, session);
    const statementBalance = account.type === "credit_card" ? -data.statementBalance : data.statementBalance;
    const bookBalance = account.balance;
    const difference = statementBalance - bookBalance;

    let transaction;
    if (difference !== 0) {
      transaction = await postEntry(ctx, {
        type: "adjustment",
        direction: difference > 0 ? "in" : "out",
        amount: Math.abs(difference),
        account: account._id,
        category: "Reconciliation",
        paymentMethod: methodForAccount(account),
        date: data.date,
        description: data.note || "Reconciliation adjustment",
        allowOverdraft: true,
      }, session);
    }
    const updated = await findAccount(ctx.workspaceId, id, session);
    updated.reconciliations.push({ date: toDay(data.date), statementBalance, bookBalance, difference, note: data.note, transaction: transaction?._id, createdBy: ctx.userId });
    await updated.save({ session });
    await audit(ctx, "account.reconciled", "Account", updated._id, { difference }, session);
    return presentAccount(updated);
  });

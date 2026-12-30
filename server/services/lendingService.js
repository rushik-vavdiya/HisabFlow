import { Party } from "../models/Lending.js";
import { Transaction } from "../models/Transaction.js";
import { Workspace } from "../models/Workspace.js";
import { apiError } from "../utils/api.js";
import { audit, createOne, runFinancial } from "../utils/db.js";
import { addDays, dayKey, toDay, today } from "../utils/dates.js";
import { formatMoney, sumPaise } from "../utils/money.js";
import { searchRegex } from "../utils/query.js";
import { findAccount, methodForAccount, postEntry, reverseEntry } from "./ledgerService.js";
import { smsAvailable } from "./lendingSmsService.js";
import { notify } from "./notificationService.js";
import { enforceLimit } from "./subscriptionService.js";

const signed = (kind, amount) => (kind === "gave" ? amount : -amount);

export const presentParty = (party) => {
  const data = party.toJSON();
  data.status = party.balance > 0 ? "receive" : party.balance < 0 ? "pay" : "settled";
  data.overdue = Boolean(party.balance !== 0 && party.dueDate && party.dueDate < today());
  return data;
};

const findParty = async (ctx, id, session) => {
  const party = await Party.findOne({ _id: id, workspace: ctx.workspaceId }).session(session || null);
  if (!party) throw apiError(404, "Person not found");
  return party;
};

// Totals across everyone with an open balance
export const lendingTotals = (parties) => {
  const open = parties.filter((p) => p.balance !== 0);
  const receive = sumPaise(open, (p) => Math.max(0, p.balance));
  const pay = sumPaise(open, (p) => Math.max(0, -p.balance));
  const late = open.filter((p) => p.dueDate && p.dueDate < today());
  return { receive, pay, net: receive - pay, overdue: sumPaise(late, (p) => Math.abs(p.balance)), overdueCount: late.length, openCount: open.length };
};

const VIEWS = {
  all: () => true,
  receive: (p) => p.balance > 0,
  pay: (p) => p.balance < 0,
  due: (p) => p.balance !== 0 && p.dueDate && p.dueDate <= addDays(today(), 7),
  settled: (p) => p.balance === 0,
};

export const listParties = async (ctx, { view = "all", search } = {}) => {
  const all = await Party.find({ workspace: ctx.workspaceId }).select("-entries").sort({ updatedAt: -1 });
  const regex = search ? searchRegex(search) : null;
  const items = all
    .filter((p) => VIEWS[view](p) && (!regex || regex.test(p.name) || regex.test(p.phone)))
    // Open balances with the nearest reminder come first
    .sort((a, b) => (a.balance === 0) - (b.balance === 0) || (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity));
  return {
    items: items.map(presentParty),
    totals: lendingTotals(all),
    smsAvailable: await smsAvailable(ctx.workspace),
    people: all.map((p) => ({ id: String(p._id), name: p.name, balance: p.balance })).sort((a, b) => a.name.localeCompare(b.name)),
  };
};

export const getParty = async (ctx, id) => {
  const party = await findParty(ctx, id);
  await party.populate("entries.account", "name type");
  return { ...presentParty(party), smsAvailable: await smsAvailable(ctx.workspace) };
};

// Raises the reminder once the date is inside the workspace's notice period
export const remindParty = async (workspace, party) => {
  if (!party.dueDate || party.balance === 0 || party.dueDate > addDays(today(), workspace.reminderDays)) return;
  const overdue = party.dueDate < today();
  const collect = party.balance > 0;
  await notify(workspace._id, {
    type: "lending", email: true, link: `/lending/${party._id}`,
    title: collect ? `Collect money from ${party.name}` : `Pay ${party.name}`,
    message: `${formatMoney(Math.abs(party.balance))} ${overdue ? "was" : "is"} due on ${dayKey(party.dueDate)}.`,
    dedupeKey: `lending:${party._id}:${dayKey(party.dueDate)}:${overdue ? "overdue" : "soon"}`,
  });
};

const remindNow = async (workspaceId, partyId) => {
  const [workspace, party] = await Promise.all([Workspace.findById(workspaceId), Party.findById(partyId).select("-entries")]);
  if (workspace && party) await remindParty(workspace, party);
};

const insertParty = async (ctx, { name, phone, notes }, session) => {
  const existing = await Party.findOne({ workspace: ctx.workspaceId, name }).collation({ locale: "en", strength: 2 }).session(session || null);
  if (existing) throw apiError(409, `${existing.name} is already in your list. Pick them from the list instead.`);
  return createOne(Party, { name, phone, notes, workspace: ctx.workspaceId, createdBy: ctx.userId }, session);
};

export const createParty = async (ctx, data) => {
  const party = await insertParty(ctx, data);
  await audit(ctx, "lending.person_created", "Party", party._id, { name: party.name });
  return presentParty(party);
};

export const updateParty = async (ctx, id, { dueDate, ...fields }) => {
  const party = await findParty(ctx, id);
  Object.assign(party, fields);
  if (dueDate !== undefined) {
    if (dueDate && party.balance === 0) throw apiError(400, "Nothing is pending, so there is nothing to remind about");
    party.dueDate = dueDate ? toDay(dueDate) : undefined;
  }
  await party.save();
  await audit(ctx, "lending.person_updated", "Party", party._id, { ...fields, dueDate });
  await remindNow(ctx.workspaceId, party._id);
  return presentParty(party);
};

export const deleteParty = async (ctx, id) => {
  const party = await findParty(ctx, id);
  if (party.balance !== 0) throw apiError(400, "Settle the balance before removing this person");
  await party.deleteOne();
  await audit(ctx, "lending.person_deleted", "Party", party._id, { name: party.name });
  return { id };
};

// Records money given or received, moving the chosen account when there is one
export const addEntry = async (ctx, data) => {
  const result = await runFinancial(ctx, "lending.entry", async (session) => {
    const party = data.party ? await findParty(ctx, data.party, session) : await insertParty(ctx, data, session);
    const before = party.balance;
    const gave = data.kind === "gave";

    let transaction;
    let account;
    if (data.account) {
      account = await findAccount(ctx.workspaceId, data.account, session);
      if (account.type === "credit_card") throw apiError(400, "Choose a bank, cash or wallet account");
      await enforceLimit(ctx.workspaceId, "transactionsPerMonth", session);
      const repaying = gave ? before < 0 : before > 0;
      transaction = await postEntry(ctx, {
        type: repaying ? "loan_repayment" : "loan_disbursement",
        direction: gave ? "out" : "in",
        amount: data.amount,
        account: account._id,
        category: gave ? "Money given" : "Money received",
        source: party.name,
        paymentMethod: methodForAccount(account),
        date: data.date,
        description: data.note || (gave ? `Gave money to ${party.name}` : `Got money from ${party.name}`),
        party: party._id,
      }, session);
    }

    party.entries.push({ kind: data.kind, amount: data.amount, date: toDay(data.date), note: data.note, account: account?._id, transaction: transaction?._id, createdBy: ctx.userId });
    party.balance = before + signed(data.kind, data.amount);
    if (party.balance === 0) party.dueDate = undefined;
    else if (data.dueDate) party.dueDate = toDay(data.dueDate);
    // A date set for collecting does not carry over once the money is owed the other way
    else if (before * party.balance < 0) party.dueDate = undefined;
    if (data.smsReminder !== undefined) party.smsReminder = data.smsReminder;
    await party.save({ session });
    return presentParty(party);
  });
  await remindNow(ctx.workspaceId, result.id);
  return result;
};

// Undoes a mistaken entry. It stays in the history, struck through.
export const undoEntry = (ctx, id, entryId) =>
  runFinancial(ctx, `lending.undo.${entryId}`, async (session) => {
    const party = await findParty(ctx, id, session);
    const entry = party.entries.id(entryId);
    if (!entry) throw apiError(404, "Entry not found");
    if (entry.isReversed) throw apiError(400, "This entry is already undone");
    if (entry.transaction) {
      const original = await Transaction.findOne({ _id: entry.transaction, workspace: ctx.workspaceId }).session(session);
      if (original) await reverseEntry(ctx, original, "Lending entry undone", session);
    }
    entry.isReversed = true;
    party.balance -= signed(entry.kind, entry.amount);
    if (party.balance === 0) party.dueDate = undefined;
    await party.save({ session });
    await audit(ctx, "lending.entry_undone", "Party", party._id, { entry: entry._id, amount: entry.amount }, session);
    return presentParty(party);
  });

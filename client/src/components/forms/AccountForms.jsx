import { FormModal } from "./FormFields.jsx";
import { accountApi } from "../../features/accounts/accountSlice.js";
import { useLookups } from "../../hooks/useApp.js";
import { ACCOUNT_TYPES, PAYMENT_METHODS } from "../../utils/constants.js";
import { todayInput, toRupees } from "../../utils/format.js";

const CARD_KEYS = ["creditLimit", "statementDay", "dueDay", "minimumDuePercent", "interestRate", "lateFee"];

// What each account type is asked about besides its name and balance. Cash has no provider or number.
const DETAILS = {
  bank: { institution: "Bank name", accountNumber: "Account number (last digits)" },
  cash: {},
  upi: { institution: "UPI app", accountNumber: "Mobile number (last digits)" },
  wallet: { institution: "Wallet provider", accountNumber: "Mobile number (last digits)" },
  credit_card: { institution: "Card issuer", accountNumber: "Card number (last digits)" },
};

// Splits flat card fields into the nested card object
const nestCard = (body) => {
  const card = {};
  const rest = { ...body };
  for (const key of CARD_KEYS) {
    if (rest[key] !== undefined) card[key] = rest[key];
    delete rest[key];
  }
  return Object.keys(card).length ? { ...rest, card } : rest;
};

export const AccountForm = ({ account, cardOnly, onClose, onSaved }) => {
  const typeOf = (v) => (cardOnly ? "credit_card" : account?.type || v.type);
  const hidden = (v) => typeOf(v) !== "credit_card";
  const detail = (name) => ({ name, label: (v) => DETAILS[typeOf(v)]?.[name], hidden: (v) => !DETAILS[typeOf(v)]?.[name], required: false, keepEmpty: true });
  const fields = [
    { name: "name", label: "Name" },
    !account && !cardOnly && { name: "type", label: "Type", type: "select", options: ACCOUNT_TYPES, default: "bank" },
    detail("institution"),
    detail("accountNumber"),
    !account && { name: "openingBalance", label: (v) => (hidden(v) ? "Opening balance (₹)" : "Current outstanding (₹)"), type: "money", allowZero: true, default: "0" },
    !account && { name: "openingDate", label: "Opening date", type: "date", default: todayInput() },
    { name: "creditLimit", label: "Credit limit (₹)", type: "money", hidden },
    { name: "statementDay", label: "Statement day", type: "number", min: 1, max: 31, default: 1, hidden },
    { name: "dueDay", label: "Due day", type: "number", min: 1, max: 31, default: 20, hidden },
    { name: "minimumDuePercent", label: "Minimum due %", type: "number", min: 0, max: 100, default: 5, hidden },
    { name: "interestRate", label: "Annual interest %", type: "number", min: 0, max: 100, default: 36, hidden },
    { name: "lateFee", label: "Late fee (₹)", type: "money", allowZero: true, default: "0", hidden },
  ].filter(Boolean);

  const defaults = account && {
    name: account.name, institution: account.institution, accountNumber: account.accountNumber,
    ...(account.card && { ...account.card, creditLimit: toRupees(account.card.creditLimit), lateFee: toRupees(account.card.lateFee) }),
  };

  return (
    <FormModal open wide title={account ? "Edit account" : cardOnly ? "Add credit card" : "Add account"} onClose={onClose} fields={fields} defaults={defaults} success="Saved"
      onSubmit={async (body) => {
        const payload = nestCard(body);
        if (account) await accountApi.update(account.id, payload);
        else if (cardOnly) await accountApi.createCard(payload);
        else await accountApi.create(payload);
        onSaved();
      }} />
  );
};

const movementFields = [
  { name: "amount", label: "Amount (₹)", type: "money" },
  { name: "date", label: "Date", type: "date", default: todayInput() },
  { name: "paymentMethod", label: "Payment method", type: "select", options: PAYMENT_METHODS, default: "bank_transfer" },
  { name: "referenceNumber", label: "Reference number", required: false },
  { name: "description", label: "Description", required: false, full: true },
];

export const TransferForm = ({ from, onClose, onSaved }) => {
  const { liquidOptions } = useLookups();
  return (
    <FormModal open title="Transfer money" onClose={onClose} success="Transfer completed" defaults={{ fromAccount: from }}
      fields={[
        { name: "fromAccount", label: "From", type: "select", options: liquidOptions },
        { name: "toAccount", label: "To", type: "select", options: liquidOptions },
        ...movementFields,
      ]}
      onSubmit={async (body) => { await accountApi.transfer(body); onSaved(); }} />
  );
};

export const FundsForm = ({ account, kind, onClose, onSaved }) => (
  <FormModal open title={`${kind === "deposit" ? "Deposit to" : "Withdraw from"} ${account.name}`} onClose={onClose} success="Recorded"
    fields={[...movementFields, { name: "treatAsIncomeOrExpense", type: "checkbox", label: kind === "deposit" ? "Count as income" : "Count as expense" }]}
    onSubmit={async (body) => { await accountApi[kind](account.id, body); onSaved(); }} />
);

export const ReconcileForm = ({ account, onClose, onSaved }) => (
  <FormModal open title="Reconcile account" onClose={onClose} success="Account reconciled"
    fields={[
      { name: "statementBalance", label: account.type === "credit_card" ? "Statement outstanding (₹)" : "Statement balance (₹)", type: "money", allowZero: true },
      { name: "date", label: "Date", type: "date", default: todayInput() },
      { name: "note", label: "Note", required: false, full: true },
    ]}
    onSubmit={async (body) => { await accountApi.reconcile(account.id, body); onSaved(); }}>
    <p className="text-xs text-stone-500">Any difference is recorded as a reconciliation adjustment.</p>
  </FormModal>
);

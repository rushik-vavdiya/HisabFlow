import { label } from "./format.js";

export const options = (values) => values.map((value) => ({ value, label: label(value) }));

export const ACCOUNT_TYPES = [
  { value: "bank", label: "Bank account" },
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI wallet" },
  { value: "wallet", label: "Digital wallet" },
  { value: "credit_card", label: "Credit card" },
];

export const PAYMENT_METHODS = options(["cash", "upi", "bank_transfer", "debit_card", "credit_card", "cheque", "wallet", "other"]);
export const TRANSACTION_TYPES = options(["opening_balance", "income", "expense", "transfer", "deposit", "withdrawal", "adjustment", "loan_disbursement", "loan_repayment", "interest_payment", "interest_received", "credit_card_payment"]);
export const BILL_TYPES = options(["electricity", "internet", "mobile", "rent", "subscription", "insurance", "school_fees", "credit_card", "vendor", "custom"]);
export const RECURRENCE = options(["daily", "weekly", "monthly", "quarterly", "yearly", "custom"]);
export const LOAN_FREQUENCIES = options(["monthly", "weekly", "quarterly", "custom"]);
export const INTEREST_METHODS = [
  { value: "reducing", label: "Reducing balance" },
  { value: "flat", label: "Flat rate" },
  { value: "interest_free", label: "Interest free" },
];
export const PARTY_TYPES = options(["bank", "institution", "friend", "family", "business", "other"]);
export const GOAL_CATEGORIES = options(["emergency", "travel", "home", "vehicle", "education", "retirement", "business", "other"]);
export const CONTACT_KINDS = options(["customer", "vendor", "both"]);
export const ROLES = options(["manager", "accountant", "staff"]);

export const DATE_RANGES = [
  { value: "today", label: "Today" },
  { value: "this_week", label: "This week" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_year", label: "This year" },
  { value: "custom", label: "Custom" },
];

export const methodFor = (account) =>
  ({ bank: "bank_transfer", cash: "cash", upi: "upi", wallet: "wallet", credit_card: "credit_card" })[account?.type] || "other";

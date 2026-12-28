export const ACCOUNT_TYPES = ["bank", "cash", "upi", "wallet", "credit_card"];
export const LIQUID_ACCOUNT_TYPES = ["bank", "cash", "upi", "wallet"];

export const PAYMENT_METHODS = ["cash", "upi", "bank_transfer", "debit_card", "credit_card", "cheque", "wallet", "other"];

// type -> accounting classification
export const TRANSACTION_TYPES = {
  opening_balance: "equity",
  income: "income",
  expense: "expense",
  transfer: "transfer",
  deposit: "equity",
  withdrawal: "equity",
  adjustment: "equity",
  loan_disbursement: "loan_principal",
  loan_repayment: "loan_principal",
  interest_payment: "expense",
  interest_received: "income",
  credit_card_payment: "liability_settlement",
};

export const DEFAULT_CATEGORIES = {
  income: ["Salary", "Freelancing", "Business income", "Interest received", "Rental income", "Other income"],
  expense: ["Rent", "Electricity", "Food", "Travel", "Shopping", "Salary", "Internet", "Loan interest", "Other expenses"],
};

export const BILL_TYPES = ["electricity", "internet", "mobile", "rent", "subscription", "insurance", "school_fees", "credit_card", "vendor", "custom"];

export const RECURRENCE = ["daily", "weekly", "monthly", "quarterly", "yearly", "custom"];

export const LOAN_FREQUENCIES = ["weekly", "monthly", "quarterly", "custom"];
export const INTEREST_METHODS = ["reducing", "flat", "interest_free"];

// Default SaaS plans (prices in paise)
// Modules that a plan can unlock. Everything else is included in every plan.
export const PLAN_FEATURES = {
  insights: "Insights and cash-flow forecast",
  goals: "Savings goals",
  recurring: "Recurring transactions",
  import_export: "CSV import and export",
  automation: "Automation rules",
  report_export: "PDF and Excel reports",
  invoicing: "Invoices and contacts",
  audit_log: "Audit log",
};

const PRO_ACCESS = ["insights", "goals", "recurring", "import_export", "automation", "report_export"];

export const DEFAULT_PLANS = [
  {
    code: "free",
    name: "Free",
    description: "For keeping track of personal money.",
    price: 0,
    yearlyPrice: 0,
    interval: "monthly",
    limits: { accounts: 5, loans: 5, members: 2, transactionsPerMonth: 500, bills: 20 },
    features: ["Accounts, income and expenses", "Bills, loans and EMI tracking", "Budgets and reports"],
    access: [],
  },
  {
    code: "pro",
    name: "Pro",
    description: "For households and freelancers who plan ahead.",
    price: 49900,
    yearlyPrice: 499000,
    interval: "monthly",
    limits: { accounts: 20, loans: 25, members: 5, transactionsPerMonth: 10000, bills: 200 },
    features: ["Everything in Free", "Higher usage limits"],
    access: PRO_ACCESS,
  },
  {
    code: "business",
    name: "Business",
    description: "For small businesses with customers and a team.",
    price: 149900,
    yearlyPrice: 1499000,
    interval: "monthly",
    limits: { accounts: 200, loans: 500, members: 50, transactionsPerMonth: 100000, bills: 5000 },
    features: ["Everything in Pro", "Room for a larger team"],
    access: Object.keys(PLAN_FEATURES),
  },
];

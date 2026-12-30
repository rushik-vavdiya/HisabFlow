import { ArrowLeftRight, BarChart3, BookUser, Calculator, CalendarClock, CalendarDays, CreditCard, FileText, HandCoins, Handshake, Landmark, LayoutDashboard, Lightbulb, PiggyBank, Receipt, Repeat, Settings, Shield, Sparkles, Target, TrendingDown, TrendingUp, Users } from "lucide-react";

export const NAV_GROUPS = [
  { title: "Overview", items: [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/insights", label: "Insights", icon: Lightbulb, permission: "reports", feature: "insights" },
    { to: "/calendar", label: "Calendar", icon: CalendarDays },
  ] },
  { title: "Money", items: [
    { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
    { to: "/income", label: "Income", icon: TrendingUp },
    { to: "/expenses", label: "Expenses", icon: TrendingDown },
    { to: "/accounts", label: "Accounts", icon: Landmark },
    { to: "/credit-cards", label: "Credit cards", icon: CreditCard },
  ] },
  { title: "Obligations", items: [
    { to: "/bills", label: "Bills", icon: Receipt },
    { to: "/loans", label: "Loans", icon: HandCoins },
    { to: "/emi", label: "EMI", icon: CalendarClock },
    { to: "/lending", label: "Lend & borrow", icon: Handshake },
    { to: "/recurring", label: "Recurring", icon: Repeat, feature: "recurring" },
  ] },
  { title: "Business", items: [
    { to: "/invoices", label: "Invoices", icon: FileText, feature: "invoicing" },
    { to: "/contacts", label: "Contacts", icon: BookUser, feature: "invoicing" },
  ] },
  { title: "Planning", items: [
    { to: "/budgets", label: "Budgets", icon: PiggyBank },
    { to: "/goals", label: "Goals", icon: Target, feature: "goals" },
    { to: "/reports", label: "Reports", icon: BarChart3, permission: "reports" },
    { to: "/calculators", label: "Calculators", icon: Calculator },
  ] },
  { title: "Workspace", items: [
    { to: "/team", label: "Team", icon: Users },
    { to: "/subscription", label: "Subscription", icon: Sparkles, permission: "billing" },
    { to: "/settings", label: "Settings", icon: Settings },
  ] },
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);
export const ADMIN_ITEM = { to: "/admin", label: "Super admin", icon: Shield };

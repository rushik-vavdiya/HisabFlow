import { lazy, Suspense } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { SiteLayout } from "../pages/site/SiteLayout.jsx";
import { ProtectedRoute, RequireAccess, RequireFeature } from "../components/layout/ProtectedRoute.jsx";
import { EmptyState, Spinner } from "../components/common/ui.jsx";
import { InvitePage } from "../pages/auth/InvitePage.jsx";

// Loads a named page export on demand
const page = (loader, name) => lazy(() => loader().then((module) => ({ default: module[name] })));

const HomePage = page(() => import("../pages/site/SitePages.jsx"), "HomePage");
const PricingPage = page(() => import("../pages/site/SitePages.jsx"), "PricingPage");
const AboutPage = page(() => import("../pages/site/SitePages.jsx"), "AboutPage");
const FaqPage = page(() => import("../pages/site/SitePages.jsx"), "FaqPage");
const ContactPage = page(() => import("../pages/site/ContactPage.jsx"), "ContactPage");
const LoginPage = page(() => import("../pages/auth/AuthPages.jsx"), "LoginPage");
const RegisterPage = page(() => import("../pages/auth/AuthPages.jsx"), "RegisterPage");
const VerifyEmailPage = page(() => import("../pages/auth/AuthPages.jsx"), "VerifyEmailPage");
const ForgotPasswordPage = page(() => import("../pages/auth/AuthPages.jsx"), "ForgotPasswordPage");
const AppLayout = page(() => import("../components/layout/AppLayout.jsx"), "AppLayout");

const DashboardPage = page(() => import("../pages/dashboard/DashboardPage.jsx"), "DashboardPage");
const TransactionsPage = page(() => import("../pages/transactions/TransactionsPage.jsx"), "TransactionsPage");
const RecurringPage = page(() => import("../pages/transactions/RecurringPage.jsx"), "RecurringPage");
const AccountsPage = page(() => import("../pages/accounts/AccountsPage.jsx"), "AccountsPage");
const AccountDetailPage = page(() => import("../pages/accounts/AccountDetailPage.jsx"), "AccountDetailPage");
const BillsPage = page(() => import("../pages/bills/BillsPage.jsx"), "BillsPage");
const BillDetailPage = page(() => import("../pages/bills/BillDetailPage.jsx"), "BillDetailPage");
const LoansPage = page(() => import("../pages/loans/LoansPage.jsx"), "LoansPage");
const CreateLoanPage = page(() => import("../pages/loans/CreateLoanPage.jsx"), "CreateLoanPage");
const LoanDetailPage = page(() => import("../pages/loans/LoanDetailPage.jsx"), "LoanDetailPage");
const LoanSchedulePage = page(() => import("../pages/loans/LoanSchedulePage.jsx"), "LoanSchedulePage");
const EmiPage = page(() => import("../pages/emi/EmiPage.jsx"), "EmiPage");
const EmiHistoryPage = page(() => import("../pages/emi/EmiPage.jsx"), "EmiHistoryPage");
const CreditCardsPage = page(() => import("../pages/creditCards/CreditCardsPage.jsx"), "CreditCardsPage");
const BudgetsPage = page(() => import("../pages/budgets/BudgetsPage.jsx"), "BudgetsPage");
const ReportsPage = page(() => import("../pages/reports/ReportsPage.jsx"), "ReportsPage");
const TeamPage = page(() => import("../pages/settings/TeamPage.jsx"), "TeamPage");
const SubscriptionPage = page(() => import("../pages/settings/SubscriptionPage.jsx"), "SubscriptionPage");
const SettingsPage = page(() => import("../pages/settings/SettingsPage.jsx"), "SettingsPage");
const AdminPage = page(() => import("../pages/settings/AdminPage.jsx"), "AdminPage");

const InsightsPage = page(() => import("../pages/planning/InsightsPage.jsx"), "InsightsPage");
const CalendarPage = page(() => import("../pages/planning/CalendarPage.jsx"), "CalendarPage");
const GoalsPage = page(() => import("../pages/planning/GoalsPage.jsx"), "GoalsPage");
const CalculatorsPage = page(() => import("../pages/planning/CalculatorsPage.jsx"), "CalculatorsPage");
const InvoicesPage = page(() => import("../pages/business/InvoicesPage.jsx"), "InvoicesPage");
const InvoiceDetailPage = page(() => import("../pages/business/InvoicesPage.jsx"), "InvoiceDetailPage");
const ContactsPage = page(() => import("../pages/business/ContactsPage.jsx"), "ContactsPage");

export const AppRouter = () => (
  <Suspense fallback={<Spinner />}>
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/contact" element={<ContactPage />} />
      </Route>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route element={<ProtectedRoute needWorkspace={false} />}>
        <Route path="/invite/:token" element={<InvitePage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/transactions" element={<TransactionsPage key="all" />} />
          <Route path="/income" element={<TransactionsPage key="income" kind="income" />} />
          <Route path="/expenses" element={<TransactionsPage key="expense" kind="expense" />} />
          <Route element={<RequireFeature feature="recurring" />}><Route path="/recurring" element={<RecurringPage />} /></Route>
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/accounts/:id" element={<AccountDetailPage />} />
          <Route path="/bills" element={<BillsPage />} />
          <Route path="/bills/:id" element={<BillDetailPage />} />
          <Route path="/loans" element={<LoansPage />} />
          <Route element={<RequireAccess permission="manage" />}>
            <Route path="/loans/create" element={<CreateLoanPage />} />
          </Route>
          <Route path="/loans/:id" element={<LoanDetailPage />} />
          <Route path="/loans/:id/schedule" element={<LoanSchedulePage />} />
          <Route path="/emi" element={<EmiPage key="emi" />} />
          <Route path="/emi/upcoming" element={<EmiPage key="upcoming" upcomingOnly />} />
          <Route path="/emi/history" element={<EmiHistoryPage />} />
          <Route path="/credit-cards" element={<CreditCardsPage />} />
          <Route path="/budgets" element={<BudgetsPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route element={<RequireFeature feature="goals" />}><Route path="/goals" element={<GoalsPage />} /></Route>
          <Route path="/calculators" element={<CalculatorsPage />} />
          <Route element={<RequireFeature feature="invoicing" />}><Route path="/invoices" element={<InvoicesPage />} /></Route>
          <Route element={<RequireFeature feature="invoicing" />}><Route path="/invoices/:id" element={<InvoiceDetailPage />} /></Route>
          <Route element={<RequireFeature feature="invoicing" />}><Route path="/contacts" element={<ContactsPage />} /></Route>
          <Route element={<RequireAccess permission="reports" />}>
            <Route path="/reports" element={<ReportsPage />} />
            <Route element={<RequireFeature feature="insights" />}><Route path="/insights" element={<InsightsPage />} /></Route>
          </Route>
          <Route path="/team" element={<TeamPage />} />
          <Route element={<RequireAccess permission="billing" />}>
            <Route path="/subscription" element={<SubscriptionPage />} />
          </Route>
          <Route path="/settings" element={<SettingsPage />} />
          <Route element={<RequireAccess superAdmin />}>
            <Route path="/admin" element={<AdminPage />} />
          </Route>
          <Route path="*" element={<EmptyState title="Page not found"><Link to="/dashboard" className="link">Back to dashboard</Link></EmptyState>} />
        </Route>
      </Route>
    </Routes>
  </Suspense>
);

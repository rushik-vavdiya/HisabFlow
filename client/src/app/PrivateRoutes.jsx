import "./privateStore.js";
import { Suspense, useEffect } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { useSelector } from "react-redux";
import { ProtectedRoute, RequireAccess, RequireFeature } from "../components/layout/ProtectedRoute.jsx";
import { ConfirmHost } from "../components/common/Modal.jsx";
import { EmptyState, Spinner } from "../components/common/ui.jsx";
import { page, whenIdle } from "./page.jsx";

const InvitePage = page(() => import("../pages/auth/InvitePage.jsx"), "InvitePage");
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
const LendingPage = page(() => import("../pages/lending/LendingPage.jsx"), "LendingPage");
const LendingDetailPage = page(() => import("../pages/lending/LendingDetailPage.jsx"), "LendingDetailPage");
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

// The menu's pages, fetched one at a time once the first page has settled, so later clicks are instant
const MENU_PAGES = [DashboardPage, TransactionsPage, AccountsPage, CreditCardsPage, BillsPage, LoansPage, LendingPage, EmiPage, RecurringPage,
  BudgetsPage, CalendarPage, InsightsPage, GoalsPage, ReportsPage, CalculatorsPage, InvoicesPage, ContactsPage, TeamPage,
  SubscriptionPage, SettingsPage];

export const preloadShell = () => Promise.all([AppLayout.preload(), DashboardPage.preload()]);

const usePagePrefetch = () => {
  const signedIn = useSelector((state) => Boolean(state.auth.user));
  useEffect(() => {
    if (!signedIn || navigator.connection?.saveData) return undefined;
    const timer = whenIdle(async () => {
      for (const item of MENU_PAGES) await item.preload().catch(() => {});
    });
    return () => clearTimeout(timer);
  }, [signedIn]);
};

// Every page that needs a login
export const PrivateRoutes = () => {
  usePagePrefetch();
  return (
    <>
      <Suspense fallback={<Spinner />}>
        <Routes>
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
              <Route path="/lending" element={<LendingPage />} />
              <Route path="/lending/:id" element={<LendingDetailPage />} />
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
      <ConfirmHost />
    </>
  );
};

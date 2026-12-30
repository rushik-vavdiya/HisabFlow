import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { ArrowLeftRight, Handshake, Plus, Receipt, TrendingDown, TrendingUp } from "lucide-react";
import { fetchAccounts } from "../../features/accounts/accountSlice.js";
import { AnimatedMoney, Button, Card, EmptyState, Money, PageHeader, PageSkeleton, Progress, Trend } from "../../components/common/ui.jsx";
import { DateRangeFilter, isValidRange } from "../../components/common/DateRangeFilter.jsx";
import { AreaSeries, BarSeries, COLORS, DonutChart } from "../../components/charts/Charts.jsx";
import { TransactionTable } from "../../components/tables/TransactionTable.jsx";
import { fetchDashboard } from "../../features/dashboard/dashboardSlice.js";
import { useCan, useDataChanged } from "../../hooks/useApp.js";
import { formatDate, formatMonth, formatPeriod, relativeDay } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const TransactionForm = dialog(() => import("../../components/forms/TransactionForm.jsx"), "TransactionForm");
const TransferForm = dialog(() => import("../../components/forms/AccountForms.jsx"), "TransferForm");
const BillForm = dialog(() => import("../bills/BillForms.jsx"), "BillForm");
const LendingEntryForm = dialog(() => import("../lending/LendingForms.jsx"), "LendingEntryForm");
const TransactionDetails = dialog(() => import("../transactions/TransactionDetails.jsx"), "TransactionDetails");

const MONTHLY_SERIES = [{ key: "income", name: "Income", color: COLORS.income }, { key: "expense", name: "Expenses", color: COLORS.expense }];
const CASH_FLOW_SERIES = [{ key: "inflow", name: "Inflow", color: COLORS.income }, { key: "outflow", name: "Outflow", color: COLORS.expense }];

const ViewAll = ({ to }) => <Link to={to} className="link text-xs">View all</Link>;

// Accounts in a row, each with its balance
const AccountCards = ({ accounts, canAdd }) => (
  <div className="stagger mb-5 flex gap-3 overflow-x-auto pb-2">
    {accounts.map((a) => (
      <Link key={a.id} to={`/accounts/${a.id}`} className="surface lift w-60 shrink-0 px-5 py-4">
        <p className="truncate text-[13px] font-semibold text-stone-900">{a.name}</p>
        <p className="text-xs capitalize text-stone-500">{a.type.replace("_", " ")}{a.accountNumber && ` · ${a.accountNumber.slice(-4)}`}</p>
        <Money value={a.type === "credit_card" ? a.outstanding : a.balance} className="mt-4 block text-xl font-medium tracking-tight" />
      </Link>
    ))}
    {canAdd && (
      <Link to="/accounts" className="flex w-36 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300 text-[13px] text-stone-500 transition-colors hover:border-brand-500 hover:text-brand-600">
        <Plus className="size-4" /> Add account
      </Link>
    )}
  </div>
);

const ACTIONS = [
  ["income", "Add income", TrendingUp],
  ["expense", "Add expense", TrendingDown],
  ["transfer", "Transfer", ArrowLeftRight],
  ["bill", "New bill", Receipt],
  ["lending", "Lend or borrow", Handshake],
];

const QuickActions = ({ onPick }) => (
  <div className="mb-5 flex flex-wrap gap-2">
    {ACTIONS.map(([key, text, Icon]) => <Button key={key} variant="secondary" icon={Icon} onClick={() => onPick(key)}>{text}</Button>)}
  </div>
);

// Everything that needs paying or collecting, oldest first
const Timeline = ({ items }) =>
  items.length === 0 ? <EmptyState title="Nothing due in the next 30 days" /> : (
    <ol className="relative ml-2 border-l border-stone-200">
      {items.map((item, i) => (
        <li key={`${item.id}-${i}`} className="relative pl-4">
          <span className={`absolute -left-[4px] top-4 size-[7px] rounded-full ${item.overdue ? "bg-red-600" : "bg-stone-400"}`} />
          <Link to={item.link} className="flex items-center gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-stone-50">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-stone-900">{item.name}</p>
              <p className={`text-xs ${item.overdue ? "font-semibold text-red-700" : "text-stone-500"}`}>{item.kind} · {relativeDay(item.dueDate)}</p>
            </div>
            <Money value={item.amount} className="text-[13px] font-medium" />
          </Link>
        </li>
      ))}
    </ol>
  );

const Figure = ({ title, value, tone, trend, hint, to }) => {
  const body = (
    <>
      <p className="eyebrow">{title}</p>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
        <AnimatedMoney value={value} tone={tone} className="text-lg font-semibold" />
        {trend}
      </div>
      <p className="mt-0.5 text-xs text-stone-500">{hint}</p>
    </>
  );
  const cls = "surface lift block min-w-0 px-5 py-4";
  return to ? <Link to={to} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
};

const Row = ({ name, value, tone, to, strong }) => {
  const body = (
    <>
      <span className={strong ? "font-medium text-stone-900" : "text-stone-600"}>{name}</span>
      <Money value={value} tone={tone} className={strong ? "font-semibold" : ""} />
    </>
  );
  const cls = `flex justify-between gap-4 rounded-md px-2 py-1.5 text-[13px] transition-colors ${strong ? "my-1 bg-stone-50" : ""}`;
  return to ? <Link to={to} className={`${cls} hover:bg-stone-50`}>{body}</Link> : <div className={cls}>{body}</div>;
};

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

export const DashboardPage = () => {
  const dispatch = useDispatch();
  const can = useCan();
  const { summary, error } = useSelector((state) => state.dashboard);
  const accounts = useSelector((state) => state.accounts.list.items);
  const user = useSelector((state) => state.auth.user);
  const [range, setRange] = useState({ range: "this_month" });
  const [selected, setSelected] = useState(null);
  const [quick, setQuick] = useState(null);

  const load = useCallback(() => {
    dispatch(fetchAccounts());
    if (isValidRange(range)) dispatch(fetchDashboard(range));
  }, [dispatch, range]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);
  const openTransaction = useCallback((t) => setSelected(t.id), []);

  if (error && !summary) return <EmptyState title={error} />;
  if (!summary) return <PageSkeleton />;
  const { totals, previous = {}, balances, charts, goals = [] } = summary;
  const savingsRate = totals.income > 0 ? Math.round((totals.netSavings / totals.income) * 100) : 0;
  const closeQuick = () => setQuick(null);
  const due = [
    ...summary.overdue.map((o) => ({ ...o, overdue: true })),
    ...(summary.upcomingLending || []),
    ...summary.upcomingBills.map((b) => ({ id: b.id, name: b.name, kind: "Bill", dueDate: b.dueDate, amount: b.remainingAmount, link: `/bills/${b.id}` })),
    ...summary.upcomingEmis.map((e) => ({ id: e.id, name: `${e.loan?.name} #${e.number}`, kind: e.loan?.type === "lent" ? "Collect EMI" : "Pay EMI", dueDate: e.dueDate, amount: e.remainingAmount, link: "/emi" })),
  ].filter((item, i, all) => all.findIndex((x) => x.id === item.id) === i)
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).slice(0, 7);

  return (
    <>
      <PageHeader title={`${greeting()}${user?.name ? `, ${user.name.split(" ")[0]}` : ""}.`} subtitle={`Your ledger for ${formatDate(summary.range.from)} – ${formatDate(summary.range.to)}`}>
        <DateRangeFilter value={range} onChange={setRange} />
      </PageHeader>

      <AccountCards accounts={accounts || []} canAdd={can("manage")} />
      {can("record") && <QuickActions onPick={setQuick} />}

      <div className="mb-5 grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <section className="grain relative flex flex-col justify-center overflow-hidden rounded-2xl bg-night px-7 py-7 text-paper shadow-lift">
          <div aria-hidden="true" className="absolute inset-0 opacity-[0.06] [background-image:repeating-linear-gradient(to_bottom,transparent_0_31px,currentColor_31px_32px)]" />
          <span aria-hidden="true" className="display pointer-events-none absolute -right-2 -top-6 text-[160px] leading-none text-white/[0.04]">₹</span>
          <p className="eyebrow relative text-paper/50!">Net worth</p>
          <AnimatedMoney value={balances.netWorth} tone="inherit" className="relative mt-3 block text-[44px] font-medium leading-none tracking-tight text-paper sm:text-[52px]" />
          <dl className="relative mt-7 grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 pt-5 [&_.eyebrow]:text-paper/50! [&_dd]:text-paper! [&_span]:text-paper!">
            {[["Assets", <Money value={balances.totalAssets} />], ["Liabilities", <Money value={balances.totalLiabilities} />], ["Savings rate", `${savingsRate}%`]].map(([name, value]) => (
              <div key={name} className="px-4 first:pl-0">
                <dt className="eyebrow">{name}</dt>
                <dd className="mt-1 text-sm font-semibold tabular-nums text-stone-900">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="grid grid-cols-2 gap-3">
          <Figure title="Income" value={totals.income} tone="income" to="/income" trend={<Trend current={totals.income} previous={previous.income} />} hint={previous.income ? "vs previous period" : "None in previous period"} />
          <Figure title="Expenses" value={totals.expense} tone="expense" to="/expenses" trend={<Trend current={totals.expense} previous={previous.expense} invert />} hint={previous.expense ? "vs previous period" : "None in previous period"} />
          <Figure title="Net savings" value={totals.netSavings} tone={totals.netSavings >= 0 ? "neutral" : "expense"} hint={`${savingsRate}% of income`} />
          <Figure title="Liquid cash" value={balances.liquid} to="/accounts" hint="Bank, cash and wallets" />
        </div>
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-[1fr_1.6fr]">
        <Card title="Coming up" subtitle="Bills, EMIs and lending" action={<ViewAll to="/calendar" />}>
          <Timeline items={due} />
        </Card>
        <Card title="Recent transactions" action={<ViewAll to="/transactions" />}>
          <TransactionTable rows={summary.recentTransactions} onSelect={openTransaction} />
        </Card>
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-3">
        <Card title="Income and expenses" subtitle="Last six months" className="lg:col-span-2">
          <BarSeries data={charts.monthly} xKey="period" formatX={formatMonth} height={340} series={MONTHLY_SERIES} />
        </Card>
        <Card title="Balance sheet">
          <div>
            <Row name="Bank" value={balances.bank} to="/accounts" />
            <Row name="Cash" value={balances.cash} to="/accounts" />
            <Row name="Wallets" value={balances.wallet} to="/accounts" />
            <Row name="Lent out" value={balances.lentLoans} to="/loans" />
            <Row name="Receivables" value={balances.receivables} to="/invoices" />
            <Row name="People owe you" value={balances.peopleOwe} to="/lending" />
            <Row name="Total assets" value={balances.totalAssets} strong />
          </div>
          <div className="mt-2 border-t border-stone-200 pt-2">
            <Row name="Borrowed loans" value={balances.borrowedLoans} to="/loans" />
            <Row name="Credit cards" value={balances.creditCardDebt} to="/credit-cards" />
            <Row name="Unpaid bills" value={balances.unpaidBills} to="/bills" />
            <Row name="You owe people" value={balances.owedToPeople} to="/lending" />
            <Row name="Total liabilities" value={balances.totalLiabilities} tone="expense" strong />
          </div>
        </Card>
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card title="Cash flow" subtitle="Money moving through liquid accounts">
          <AreaSeries data={charts.cashFlow} xKey="period" formatX={formatPeriod} series={CASH_FLOW_SERIES} />
        </Card>
        <Card title="Expense categories"><DonutChart data={charts.expenseCategories} nameKey="category" valueKey="total" /></Card>
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-3">
        <Card title="Account distribution"><DonutChart data={charts.accountDistribution} nameKey="name" valueKey="balance" /></Card>
        <Card title="Loan repayment" action={<ViewAll to="/loans" />}>
          {charts.loanProgress.length === 0 ? <EmptyState title="No active loans" /> : (
            <ul className="space-y-4">
              {charts.loanProgress.map((l, i) => {
                const percent = Math.round((l.paid / Math.max(1, l.paid + l.remaining)) * 100);
                return (
                  <li key={`${l.name}-${i}`}>
                    <div className="mb-1.5 flex justify-between gap-2 text-[13px]"><span className="truncate">{l.name}</span><span className="text-stone-500">{percent}% · <Money value={l.remaining} /> left</span></div>
                    <Progress percent={percent} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card title="Savings goals" action={<ViewAll to="/goals" />}>
          {goals.length === 0 ? <EmptyState title="No active goals"><Link to="/goals" className="link">Create a goal</Link></EmptyState> : (
            <ul className="space-y-4">
              {goals.map((g) => (
                <li key={g.id}>
                  <div className="mb-1.5 flex justify-between gap-2 text-[13px]"><span className="truncate">{g.name}</span><span className="text-stone-500"><Money value={g.savedAmount} /> of <Money value={g.targetAmount} /></span></div>
                  <Progress percent={(g.savedAmount / g.targetAmount) * 100} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {selected && <TransactionDetails id={selected} onClose={() => setSelected(null)} onChanged={load} />}
      {(quick === "income" || quick === "expense") && <TransactionForm open type={quick} onClose={closeQuick} onSaved={load} />}
      {quick === "transfer" && <TransferForm onClose={closeQuick} onSaved={load} />}
      {quick === "bill" && <BillForm onClose={closeQuick} onSaved={load} />}
      {quick === "lending" && <LendingEntryForm onClose={closeQuick} onSaved={load} />}
    </>
  );
};

import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Card, EmptyState, Money, PageHeader, PageSkeleton, Progress, Trend } from "../../components/common/ui.jsx";
import { DateRangeFilter, isValidRange } from "../../components/common/DateRangeFilter.jsx";
import { AreaSeries, BarSeries, COLORS, DonutChart } from "../../components/charts/Charts.jsx";
import { TransactionTable } from "../../components/tables/TransactionTable.jsx";
import { TransactionDetails } from "../transactions/TransactionDetails.jsx";
import { fetchDashboard } from "../../features/dashboard/dashboardSlice.js";
import { useCan, useDataChanged } from "../../hooks/useApp.js";
import { formatDate, formatMonth, formatPeriod, relativeDay } from "../../utils/format.js";

const DueList = ({ items, empty, overdue }) =>
  items.length === 0 ? <EmptyState title={empty} /> : (
    <ul className="divide-y divide-stone-100">
      {items.slice(0, 6).map((item) => (
        <li key={item.id}>
          <Link to={item.link} className="flex items-baseline gap-3 py-2.5 hover:bg-stone-50">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-stone-900">{item.name}</p>
              <p className={`text-xs ${overdue ? "text-red-700" : "text-stone-500"}`}>{item.kind} · {relativeDay(item.dueDate)}</p>
            </div>
            <Money value={item.amount} className="text-[13px] font-medium" />
          </Link>
        </li>
      ))}
    </ul>
  );

const ViewAll = ({ to }) => <Link to={to} className="link text-xs">View all</Link>;

const Figure = ({ title, value, tone, trend, hint, to }) => {
  const body = (
    <>
      <p className="eyebrow">{title}</p>
      <div className="mt-2 flex flex-wrap items-baseline gap-2">
        <Money value={value} tone={tone} className="text-xl font-medium tracking-tight" />
        {trend}
      </div>
      <p className="mt-1 text-xs text-stone-500">{hint}</p>
    </>
  );
  return to ? <Link to={to} className="block px-5 py-4 transition-colors hover:bg-stone-50">{body}</Link> : <div className="px-5 py-4">{body}</div>;
};

const Row = ({ name, value, tone, to, strong }) => {
  const body = (
    <>
      <span className={strong ? "font-medium text-stone-900" : "text-stone-600"}>{name}</span>
      <Money value={value} tone={tone} className={strong ? "font-semibold" : ""} />
    </>
  );
  const cls = `flex justify-between gap-4 py-2 text-[13px] ${strong ? "border-t border-stone-300" : ""}`;
  return to ? <Link to={to} className={`${cls} hover:text-stone-900`}>{body}</Link> : <div className={cls}>{body}</div>;
};

export const DashboardPage = () => {
  const dispatch = useDispatch();
  const can = useCan();
  const { summary, error } = useSelector((state) => state.dashboard);
  const [range, setRange] = useState({ range: "this_month" });
  const [selected, setSelected] = useState(null);

  const load = useCallback(() => { if (isValidRange(range)) dispatch(fetchDashboard(range)); }, [dispatch, range]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);

  if (error && !summary) return <EmptyState title={error} />;
  if (!summary) return <PageSkeleton />;
  const { totals, previous = {}, balances, charts, goals = [] } = summary;
  const savingsRate = totals.income > 0 ? Math.round((totals.netSavings / totals.income) * 100) : 0;

  return (
    <>
      <PageHeader title="Overview" subtitle={`${formatDate(summary.range.from)} – ${formatDate(summary.range.to)}`}>
        <DateRangeFilter value={range} onChange={setRange} />
      </PageHeader>

      {summary.accountCount === 0 && (
        <div className="surface mb-6 flex flex-wrap items-center justify-between gap-4 border-l-2 border-l-brand-600 px-5 py-4">
          <div>
            <p className="text-sm font-medium text-stone-900">Add your first account</p>
            <p className="text-[13px] text-stone-500">You need a bank, cash or wallet account before recording transactions.</p>
          </div>
          <Link to="/accounts" className="inline-flex h-9 items-center rounded-md bg-ink px-3.5 text-[13px] font-medium text-on-ink hover:opacity-85">Go to accounts</Link>
        </div>
      )}

      <div className="ledger-strip mb-6 sm:grid-cols-2 xl:grid-cols-4">
        <Figure title="Income" value={totals.income} tone="income" to="/income" trend={<Trend current={totals.income} previous={previous.income} />} hint={previous.income ? "vs previous period" : "None in previous period"} />
        <Figure title="Expenses" value={totals.expense} tone="expense" to="/expenses" trend={<Trend current={totals.expense} previous={previous.expense} invert />} hint={previous.expense ? "vs previous period" : "None in previous period"} />
        <Figure title="Net savings" value={totals.netSavings} tone={totals.netSavings >= 0 ? "neutral" : "expense"} hint={`${savingsRate}% of income`} />
        <Figure title="Liquid cash" value={balances.liquid} to="/accounts" hint="Bank, cash and wallets" />
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <Card title="Income and expenses" subtitle="Last six months" className="lg:col-span-2">
          <BarSeries data={charts.monthly} xKey="period" formatX={formatMonth} height={390} series={[{ key: "income", name: "Income", color: COLORS.income }, { key: "expense", name: "Expenses", color: COLORS.expense }]} />
        </Card>
        <Card title="Balance sheet">
          <p className="eyebrow">Net worth</p>
          <Money value={balances.netWorth} className="mt-1 block font-serif text-3xl font-semibold tracking-tight" />
          <div className="mt-4 border-t border-stone-200 pt-2">
            <Row name="Bank" value={balances.bank} to="/accounts" />
            <Row name="Cash" value={balances.cash} to="/accounts" />
            <Row name="Wallets" value={balances.wallet} to="/accounts" />
            <Row name="Lent out" value={balances.lentLoans} to="/loans" />
            <Row name="Receivables" value={balances.receivables} to="/invoices" />
            <Row name="Total assets" value={balances.totalAssets} strong />
          </div>
          <div className="mt-2 border-t border-stone-200 pt-2">
            <Row name="Borrowed loans" value={balances.borrowedLoans} to="/loans" />
            <Row name="Credit cards" value={balances.creditCardDebt} to="/credit-cards" />
            <Row name="Unpaid bills" value={balances.unpaidBills} to="/bills" />
            <Row name="Total liabilities" value={balances.totalLiabilities} tone="expense" strong />
          </div>
        </Card>
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <Card title="Upcoming EMIs" action={<ViewAll to="/emi" />}>
          <DueList empty="No EMIs in the next 30 days" items={summary.upcomingEmis.map((e) => ({ id: e.id, name: `${e.loan?.name} #${e.number}`, kind: e.loan?.type === "lent" ? "Collect" : "Pay", dueDate: e.dueDate, amount: e.remainingAmount, link: "/emi" }))} />
        </Card>
        <Card title="Upcoming bills" action={<ViewAll to="/bills" />}>
          <DueList empty="No bills in the next 30 days" items={summary.upcomingBills.map((b) => ({ id: b.id, name: b.name, kind: "Bill", dueDate: b.dueDate, amount: b.remainingAmount, link: `/bills/${b.id}` }))} />
        </Card>
        <Card title="Overdue payments"><DueList overdue empty="Nothing overdue" items={summary.overdue} /></Card>
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <Card title="Cash flow" subtitle="Money moving through liquid accounts">
          <AreaSeries data={charts.cashFlow} xKey="period" formatX={formatPeriod} series={[{ key: "inflow", name: "Inflow", color: COLORS.income }, { key: "outflow", name: "Outflow", color: COLORS.expense }]} />
        </Card>
        <Card title="Expense categories"><DonutChart data={charts.expenseCategories} nameKey="category" valueKey="total" /></Card>
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-3">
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

      <Card title="Recent transactions" action={<div className="flex gap-4">{can("reports") && <Link to="/insights" className="link text-xs">Insights</Link>}<ViewAll to="/transactions" /></div>}>
        <TransactionTable rows={summary.recentTransactions} onSelect={(t) => setSelected(t.id)} />
      </Card>
      {selected && <TransactionDetails id={selected} onClose={() => setSelected(null)} onChanged={load} />}
    </>
  );
};

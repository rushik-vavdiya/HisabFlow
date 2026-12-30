import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Download } from "lucide-react";

import { Button, Card, EmptyState, Money, PageHeader, Spinner, StatCard, Tabs } from "../../components/common/ui.jsx";
import { DateRangeFilter, isValidRange } from "../../components/common/DateRangeFilter.jsx";
import { DataTable } from "../../components/tables/DataTable.jsx";
import { AreaSeries, BarSeries, COLORS, DonutChart } from "../../components/charts/Charts.jsx";
import { fetchReport, reportApi } from "../../features/dashboard/dashboardSlice.js";
import { Link } from "react-router-dom";
import { runAction, useCan, useFeature, useDataChanged } from "../../hooks/useApp.js";
import { formatDate, formatMonth, formatPeriod, label } from "../../utils/format.js";

const MONTHLY_SERIES = [{ key: "income", name: "Income", color: COLORS.income }, { key: "expense", name: "Expenses", color: COLORS.expense }];
const CASH_FLOW_SERIES = [{ key: "inflow", name: "Inflow", color: COLORS.accent }, { key: "outflow", name: "Outflow", color: COLORS.expense }];

const money = (key, header, tone) => ({ key, header, align: "right", render: (r) => <Money value={r[key]} tone={tone} /> });
const text = (key, header, format) => ({ key, header, render: (r) => (format ? format(r[key]) : r[key]) });

const periodColumns = [text("period", "Period", formatPeriod), money("income", "Income", "income"), money("expense", "Expenses", "expense"), money("netSavings", "Net savings")];
const loanColumns = [text("name", "Loan"), text("party", "Party"), money("principal", "Principal"), money("outstanding", "Outstanding"), money("interestPaid", "Interest"), text("status", "Status", label)];

const SECTIONS = {
  income: (r) => [["Monthly income and expenses", r.monthly, periodColumns], ["Yearly income and expenses", r.yearly, periodColumns]],
  cash: (r) => [
    ["Cash flow", r.cashFlow, [text("period", "Period", formatPeriod), money("inflow", "Inflow", "income"), money("outflow", "Outflow", "expense"), money("net", "Net")]],
    ["Account balances", r.accounts, [text("name", "Account"), text("type", "Type", label), money("balance", "Balance")]],
  ],
  loans: (r) => [
    ["Loan liabilities", r.loanLiabilities, loanColumns],
    ["Loan receivables", r.loanReceivables, loanColumns],
    ["Lend and borrow", r.lending || [], [text("name", "Person"), text("position", "Position"), text("dueDate", "Due", formatDate), money("amount", "Amount")]],
    ["EMI payments", r.emiPayments, [text("date", "Date", formatDate), text("loan", "Loan"), text("kind", "Kind", label), text("account", "Account"), money("amount", "Amount"), money("principal", "Principal"), money("interest", "Interest")]],
  ],
  spending: (r) => [
    ["Category-wise spending", r.categorySpending, [text("category", "Category"), money("total", "Spent", "expense")]],
    ["Payment-method breakdown", r.paymentMethods, [text("method", "Method", label), money("income", "Income", "income"), money("expense", "Expenses", "expense")]],
    ["Outstanding bills", r.outstandingBills, [text("name", "Bill"), text("dueDate", "Due", formatDate), money("amount", "Amount"), money("remaining", "Remaining"), text("status", "Status", label)]],
  ],
};

export const ReportsPage = () => {
  const dispatch = useDispatch();
  const hasFeature = useFeature();
  const can = useCan();
  const { report, error } = useSelector((state) => state.dashboard);
  const [range, setRange] = useState({ range: "this_year" });
  const [tab, setTab] = useState("income");

  const load = useCallback(() => { if (isValidRange(range)) dispatch(fetchReport(range)); }, [dispatch, range]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);
  if (error && !report) return <EmptyState title={error} />;
  if (!report) return <Spinner />;

  const exportAs = (format) => runAction(() => reportApi.export(format, range), "Report downloaded");

  return (
    <>
      <PageHeader title="Reports" subtitle={`${formatDate(report.range.from)} – ${formatDate(report.range.to)}`}>
        <DateRangeFilter value={range} onChange={setRange} />
        {hasFeature("report_export") ? <>
          <Button variant="secondary" icon={Download} onClick={() => exportAs("pdf")}>PDF</Button>
          <Button variant="secondary" icon={Download} onClick={() => exportAs("xlsx")}>Excel</Button>
        </> : can("billing") && <Link to="/subscription" className="link text-[13px]">Upgrade to export</Link>}
      </PageHeader>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard title="Income" value={report.totals.income} tone="income" />
        <StatCard title="Expenses" value={report.totals.expense} tone="expense" />
        <StatCard title="Net savings" value={report.totals.netSavings} />
        <StatCard title="Interest paid" value={report.totals.interestPaid} tone="expense" />
        <StatCard title="Interest received" value={report.totals.interestReceived} tone="income" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "income", label: "Income & expenses" }, { value: "cash", label: "Cash & accounts" }, { value: "loans", label: "Loans & lending" }, { value: "spending", label: "Spending & bills" }]} />
      {tab === "income" && (
        <Card title="Monthly trend" className="mb-6">
          <BarSeries data={report.monthly} xKey="period" formatX={formatMonth} series={MONTHLY_SERIES} />
        </Card>
      )}
      {tab === "cash" && (
        <Card title="Cash flow trend" className="mb-6">
          <AreaSeries data={report.cashFlow} xKey="period" formatX={formatPeriod} series={CASH_FLOW_SERIES} />
        </Card>
      )}
      {tab === "spending" && (
        <Card title="Spending mix" className="mb-6"><DonutChart data={report.categorySpending} nameKey="category" valueKey="total" /></Card>
      )}
      <div className="space-y-6">
        {SECTIONS[tab](report).map(([title, rows, columns]) => <Card key={title} title={title}><DataTable rows={rows} columns={columns} /></Card>)}
      </div>
    </>
  );
};

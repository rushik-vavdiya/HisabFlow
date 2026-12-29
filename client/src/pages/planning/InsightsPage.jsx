import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { AlertOctagon, AlertTriangle, ArrowRight, CheckCircle2, Info } from "lucide-react";

import { Card, EmptyState, IconTile, Money, PageHeader, PageSkeleton, Progress, Ring, StatCard, Tabs } from "../../components/common/ui.jsx";
import { AreaSeries, COLORS, PIE } from "../../components/charts/Charts.jsx";
import { fetchInsights } from "../../features/planning/planningSlice.js";
import { useDataChanged } from "../../hooks/useApp.js";
import { formatDate, formatShortDate } from "../../utils/format.js";

const LEVELS = { danger: [AlertOctagon, "expense"], warn: [AlertTriangle, "warn"], info: [Info, "neutral"], good: [CheckCircle2, "income"] };
const scoreColor = (score) => (score >= 80 ? COLORS.income : score >= 65 ? COLORS.accent : score >= 45 ? COLORS.warn : COLORS.expense);
const scoreBar = (score) => (score >= 80 ? "bg-emerald-500" : score >= 65 ? "bg-brand-600" : score >= 45 ? "bg-amber-500" : "bg-red-500");

export const InsightsPage = () => {
  const dispatch = useDispatch();
  const { insights, error } = useSelector((state) => state.planning);
  const [days, setDays] = useState(60);
  const load = useCallback(() => dispatch(fetchInsights(days)), [dispatch, days]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);

  if (error && !insights) return <EmptyState title={error} />;
  if (!insights) return <PageSkeleton />;
  const { health, metrics, trends, payees, forecast, tips } = insights;
  const maxPayee = Math.max(1, ...payees.map((p) => p.total));

  return (
    <>
      <PageHeader title="Insights" subtitle="Financial health, forecasts and recommendations from your ledger" />

      <div className="mb-6 grid gap-6 lg:grid-cols-5">
        <Card title="Financial health" subtitle="Based on your last three months" className="lg:col-span-2">
          <div className="mb-6 flex items-center gap-5">
            <Ring percent={health.score} size={120} stroke={6} color={scoreColor(health.score)}>
              <span className="text-3xl font-semibold text-stone-900">{health.score}</span>
              <span className="text-[11px] text-stone-500">of 100</span>
            </Ring>
            <div>
              <p className="text-lg font-semibold text-stone-900">{health.grade}</p>
              <p className="mt-1 text-sm text-stone-500">A weighted score of savings, runway, debt, credit use and payment discipline.</p>
            </div>
          </div>
          <ul className="space-y-4">
            {health.factors.map((f) => (
              <li key={f.key}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium text-stone-800">{f.label}</span><span className="font-semibold text-stone-900">{f.value}</span></div>
                <Progress percent={f.score} tone={scoreBar(f.score)} className="h-1.5" />
                <p className="mt-1 text-[11px] text-stone-400">{f.target}</p>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Recommendations" subtitle={`${tips.length} things worth your attention`} className="lg:col-span-3">
          {tips.length === 0 ? <EmptyState title="Everything looks steady" /> : (
            <ul className="divide-y divide-stone-100">
              {tips.map((t) => {
                const [Icon, tone] = LEVELS[t.level];
                return (
                  <li key={t.title}>
                    <Link to={t.link} className="group flex items-start gap-3 py-3 hover:bg-stone-50">
                      <IconTile icon={Icon} tone={tone} />
                      <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-stone-900">{t.title}</p><p className="mt-0.5 text-sm text-stone-500">{t.message}</p></div>
                      <ArrowRight className="mt-2 size-4 text-stone-300 group-hover:text-brand-500" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Avg monthly income" value={metrics.avgIncome} tone="income" />
        <StatCard title="Avg monthly spend" value={metrics.avgExpense} tone="expense" />
        <StatCard title="Projected month spend" value={metrics.projectedSpend} hint={<>So far <Money value={metrics.currentSpend} /></>} />
        <StatCard title="Monthly EMIs" value={metrics.monthlyEmi} tone="warn" hint={`${metrics.debtRatio}% of income`} />
      </div>

      <Card title="Cash-flow forecast" subtitle="Scheduled bills, EMIs, invoices and recurring items plus your average daily spending" className="mb-6"
        action={<Tabs className="" value={days} onChange={setDays} tabs={[30, 60, 90, 180].map((d) => ({ value: d, label: `${d}d` }))} />}>
        <div className="mb-5 grid gap-4 border-y border-stone-200 py-4 sm:grid-cols-4">
          {[["Expected inflow", forecast.inflow, "income"], ["Expected outflow", forecast.outflow, "expense"], [`Balance in ${forecast.days} days`, forecast.closing, forecast.closing < 0 ? "expense" : "neutral"], [`Lowest · ${formatDate(forecast.lowest.date)}`, forecast.lowest.balance, forecast.lowest.balance < 0 ? "expense" : "warn"]].map(([name, value, tone]) => (
            <div key={name}><p className="text-xs text-stone-500">{name}</p><Money value={value} tone={tone} className="text-lg font-semibold" /></div>
          ))}
        </div>
        <AreaSeries data={forecast.series} xKey="date" formatX={formatShortDate} zeroLine height={300} series={[{ key: "balance", name: "Projected balance", color: COLORS.accent }]} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Category trends" subtitle="This month against your three-month average">
          {trends.length === 0 ? <EmptyState title="No spending this month" /> : (
            <ul className="divide-y divide-stone-100">
              {trends.map((t) => (
                <li key={t.category} className="flex items-center justify-between gap-3 py-3">
                  <div><p className="text-sm font-medium text-stone-900">{t.category}</p><p className="text-xs text-stone-500">Average <Money value={t.average} /></p></div>
                  <div className="text-right">
                    <Money value={t.current} className="text-sm font-semibold" />
                    <p className={`text-xs font-medium ${t.change === null ? "text-stone-400" : t.change > 0 ? "text-red-600" : "text-emerald-700"}`}>{t.change === null ? "New" : `${t.change > 0 ? "+" : ""}${t.change}%`}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Top payees" subtitle="Last 90 days">
          {payees.length === 0 ? <EmptyState title="No payees recorded">Fill in “Paid to” on expenses to see this.</EmptyState> : (
            <ul className="space-y-4">
              {payees.map((p, i) => (
                <li key={p.name}>
                  <div className="mb-1.5 flex justify-between text-sm"><span className="truncate font-medium">{p.name}</span><Money value={p.total} className="font-semibold" /></div>
                  <div className="h-1.5 overflow-hidden bg-stone-100"><div className="h-full" style={{ width: `${(p.total / maxPayee) * 100}%`, background: PIE[i % PIE.length] }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
};

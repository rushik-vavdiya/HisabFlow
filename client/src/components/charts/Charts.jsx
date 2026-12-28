import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompact, formatMoney } from "../../utils/format.js";
import { EmptyState, Money } from "../common/ui.jsx";

export const COLORS = { income: "#3f6f54", expense: "#b5523b", neutral: "#a39e90", accent: "#3d5a73", warn: "#b8862f" };
export const PIE = ["#3f6f54", "#3d5a73", "#b8862f", "#b5523b", "#6d5f7a", "#8a8577"];

const tooltip = {
  formatter: (value) => formatMoney(value),
  contentStyle: { borderRadius: 4, fontSize: 12, background: "var(--color-surface)", border: "1px solid var(--color-stone-300)", color: "var(--color-stone-900)", boxShadow: "none" },
  labelStyle: { color: "var(--color-stone-500)", marginBottom: 4 },
  cursor: { fill: "var(--color-stone-100)" },
};
const axis = { fontSize: 11, stroke: "var(--color-stone-500)", tickLine: false, axisLine: false };
const grid = <CartesianGrid vertical={false} stroke="var(--color-stone-100)" />;
const legend = <Legend iconType="square" iconSize={8} align="left" verticalAlign="top" wrapperStyle={{ fontSize: 12, paddingBottom: 12 }} />;
const NoData = () => <EmptyState title="No data for this period" />;

// series: [{ key, name, color }]
export const BarSeries = ({ data, xKey, series, stacked, formatX, height = 260 }) => {
  if (!data?.length) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} barGap={2}>
        {grid}
        <XAxis dataKey={xKey} tickFormatter={formatX} {...axis} />
        <YAxis tickFormatter={formatCompact} width={56} {...axis} />
        <Tooltip {...tooltip} labelFormatter={formatX} />
        {legend}
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} maxBarSize={28} stackId={stacked ? "a" : undefined} isAnimationActive={false} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
};

export const AreaSeries = ({ data, xKey, series, formatX, height = 260, zeroLine }) => {
  if (!data?.length) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data}>
        {grid}
        <XAxis dataKey={xKey} tickFormatter={formatX} minTickGap={24} {...axis} />
        <YAxis tickFormatter={formatCompact} width={56} {...axis} />
        <Tooltip {...tooltip} cursor={{ stroke: "var(--color-stone-300)" }} labelFormatter={formatX} />
        {series.length > 1 && legend}
        {zeroLine && <ReferenceLine y={0} stroke={COLORS.expense} strokeDasharray="3 3" />}
        {series.map((s) => <Area key={s.key} type="linear" dataKey={s.key} name={s.name} stroke={s.color} fill={s.color} fillOpacity={0.08} strokeWidth={1.75} dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />)}
      </AreaChart>
    </ResponsiveContainer>
  );
};

// Ranked breakdown of a total
export const DonutChart = ({ data, nameKey, valueKey }) => {
  const items = (data || []).filter((item) => item[valueKey] > 0).sort((a, b) => b[valueKey] - a[valueKey]);
  if (!items.length) return <NoData />;
  const total = items.reduce((sum, item) => sum + item[valueKey], 0);
  const shown = items.length > 6
    ? [...items.slice(0, 5), { [nameKey]: "Others", [valueKey]: items.slice(5).reduce((sum, item) => sum + item[valueKey], 0) }]
    : items;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="eyebrow">Total</span>
        <Money value={total} className="text-sm font-semibold" />
      </div>
      <div className="mb-4 flex h-2.5 gap-px overflow-hidden rounded-[1px]">
        {shown.map((item, i) => <div key={item[nameKey]} style={{ width: `${(item[valueKey] / total) * 100}%`, background: PIE[i % PIE.length] }} />)}
      </div>
      <ul className="divide-y divide-stone-100">
        {shown.map((item, i) => (
          <li key={item[nameKey]} className="flex items-center gap-2.5 py-2 text-[13px]">
            <span className="size-2 shrink-0" style={{ background: PIE[i % PIE.length] }} />
            <span className="min-w-0 flex-1 truncate text-stone-700">{item[nameKey]}</span>
            <Money value={item[valueKey]} />
            <span className="w-9 text-right font-mono text-[11px] text-stone-500">{Math.round((item[valueKey] / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

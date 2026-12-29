import { useId, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompact, formatMoney } from "../../utils/format.js";
import { usePreferences } from "../../hooks/usePreferences.js";
import { EmptyState, Money } from "../common/ui.jsx";

export const COLORS = { income: "#2c6a4a", expense: "#d4512a", neutral: "#9a9384", accent: "#3d6b8c", warn: "#e0a526" };
export const PIE = ["#2c6a4a", "#d4512a", "#e0a526", "#3d6b8c", "#8a6a9c", "#9a9384"];

const tooltip = {
  formatter: (value) => formatMoney(value),
  contentStyle: { borderRadius: 12, fontSize: 12, padding: "10px 14px", background: "var(--color-surface)", border: "1px solid var(--color-stone-200)", color: "var(--color-stone-900)", boxShadow: "var(--shadow-pop)" },
  labelStyle: { color: "var(--color-stone-500)", marginBottom: 4, fontWeight: 600 },
  cursor: { fill: "var(--color-stone-100)", radius: 3 },
};
const axis = { fontSize: 11, stroke: "var(--color-stone-500)", tickLine: false, axisLine: false };
const grid = <CartesianGrid vertical={false} stroke="var(--color-stone-200)" />;
const legend = <Legend itemSorter={null} iconType="circle" iconSize={8} align="left" verticalAlign="top" wrapperStyle={{ fontSize: 12, paddingBottom: 12 }} />;
const NoData = () => <EmptyState title="No data for this period" />;

// Gradient ids must be unique for every chart on the page
const useGradients = (series) => {
  const id = useId().replace(/:/g, "");
  return {
    fill: (key) => `url(#${id}-${key})`,
    defs: (from, to) => (
      <defs>
        {series.map((s) => (
          <linearGradient key={s.key} id={`${id}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={s.color} stopOpacity={from} />
            <stop offset="100%" stopColor={s.color} stopOpacity={to} />
          </linearGradient>
        ))}
      </defs>
    ),
  };
};

// series: [{ key, name, color }]
export const BarSeries = ({ data, xKey, series, stacked, formatX, height = 260 }) => {
  const gradients = useGradients(series);
  if (!data?.length) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} barGap={4}>
        {gradients.defs(1, 1)}
        {grid}
        <XAxis dataKey={xKey} tickFormatter={formatX} {...axis} />
        <YAxis tickFormatter={formatCompact} width={56} {...axis} />
        <Tooltip {...tooltip} labelFormatter={formatX} />
        {legend}
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} fill={gradients.fill(s.key)} color={s.color} legendType="circle" maxBarSize={26} radius={stacked ? 0 : [2, 2, 0, 0]} stackId={stacked ? "a" : undefined} animationDuration={900} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
};

export const AreaSeries = ({ data, xKey, series, formatX, height = 260, zeroLine }) => {
  const gradients = useGradients(series);
  if (!data?.length) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data}>
        {gradients.defs(0.1, 0.02)}
        {grid}
        <XAxis dataKey={xKey} tickFormatter={formatX} minTickGap={24} {...axis} />
        <YAxis tickFormatter={formatCompact} width={56} {...axis} />
        <Tooltip {...tooltip} cursor={{ stroke: "var(--color-stone-300)", strokeDasharray: "4 4" }} labelFormatter={formatX} />
        {series.length > 1 && legend}
        {zeroLine && <ReferenceLine y={0} stroke={COLORS.expense} strokeDasharray="3 3" />}
        {series.map((s) => <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} fill={gradients.fill(s.key)} fillOpacity={1} strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--color-surface)" }} animationDuration={1200} />)}
      </AreaChart>
    </ResponsiveContainer>
  );
};

// Share of a total as a donut with a ranked list
export const DonutChart = ({ data, nameKey, valueKey }) => {
  const [active, setActive] = useState(null);
  const { privacy } = usePreferences();
  const items = (data || []).filter((item) => item[valueKey] > 0).sort((a, b) => b[valueKey] - a[valueKey]);
  if (!items.length) return <NoData />;
  const total = items.reduce((sum, item) => sum + item[valueKey], 0);
  const shown = items.length > 6
    ? [...items.slice(0, 5), { [nameKey]: "Others", [valueKey]: items.slice(5).reduce((sum, item) => sum + item[valueKey], 0) }]
    : items;
  const focus = active === null ? null : shown[active];
  const dim = (i) => (active === null || active === i ? 1 : 0.3);
  return (
    <div>
      <div className="relative mb-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={shown} dataKey={valueKey} nameKey={nameKey} innerRadius={64} outerRadius={82} paddingAngle={shown.length > 1 ? 1 : 0} cornerRadius={0} stroke="none" animationDuration={1000}
              onMouseEnter={(_, i) => setActive(i)} onMouseLeave={() => setActive(null)}>
              {shown.map((item, i) => <Cell key={item[nameKey]} fill={PIE[i % PIE.length]} opacity={dim(i)} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-16 text-center">
          <span className="eyebrow max-w-24 truncate">{focus ? focus[nameKey] : "Total"}</span>
          <span className="text-sm font-semibold text-stone-900">{privacy ? "₹ ••••" : formatCompact(focus ? focus[valueKey] : total)}</span>
        </div>
      </div>
      <ul>
        {shown.map((item, i) => (
          <li key={item[nameKey]} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
            className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] transition-colors ${active === i ? "bg-stone-100" : ""}`}>
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: PIE[i % PIE.length] }} />
            <span className="min-w-0 flex-1 truncate text-stone-700">{item[nameKey]}</span>
            <Money value={item[valueKey]} className="font-medium" />
            <span className="w-9 text-right font-mono text-[11px] text-stone-500">{Math.round((item[valueKey] / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

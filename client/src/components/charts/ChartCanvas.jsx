import { useId } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompact, formatMoney } from "../../utils/format.js";
import { COLORS, PIE } from "./colors.js";

const tooltip = {
  formatter: (value) => formatMoney(value),
  contentStyle: { borderRadius: 12, fontSize: 12, padding: "10px 14px", background: "var(--color-surface)", border: "1px solid var(--color-stone-200)", color: "var(--color-stone-900)", boxShadow: "var(--shadow-pop)" },
  labelStyle: { color: "var(--color-stone-500)", marginBottom: 4, fontWeight: 600 },
  cursor: { fill: "var(--color-stone-100)", radius: 3 },
};
const axis = { fontSize: 11, stroke: "var(--color-stone-500)", tickLine: false, axisLine: false };
const grid = <CartesianGrid vertical={false} stroke="var(--color-stone-200)" />;
const legend = <Legend itemSorter={null} iconType="circle" iconSize={8} align="left" verticalAlign="top" wrapperStyle={{ fontSize: 12, paddingBottom: 12 }} />;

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

// The ring of a donut chart; dim gives the opacity of a slice
export const DonutRing = ({ shown, nameKey, valueKey, dim, setActive }) => (
  <ResponsiveContainer width="100%" height="100%">
    <PieChart>
      <Pie data={shown} dataKey={valueKey} nameKey={nameKey} innerRadius={64} outerRadius={82} paddingAngle={shown.length > 1 ? 1 : 0} cornerRadius={0} stroke="none" animationDuration={1000}
        onMouseEnter={(_, i) => setActive(i)} onMouseLeave={() => setActive(null)}>
        {shown.map((item, i) => <Cell key={item[nameKey]} fill={PIE[i % PIE.length]} opacity={dim(i)} />)}
      </Pie>
    </PieChart>
  </ResponsiveContainer>
);

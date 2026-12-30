import { memo, useState } from "react";
import { formatCompact } from "../../utils/money.js";
import { usePreferences } from "../../hooks/usePreferences.js";
import { onDemand } from "../../app/page.jsx";
import { EmptyState, Money } from "../common/ui.jsx";
import { PIE } from "./colors.js";

export { COLORS, PIE } from "./colors.js";

// The chart library is large. It loads next to the page, and each chart keeps its space until it is ready.
const loadCanvas = () => import("./ChartCanvas.jsx");
const BarCanvas = onDemand(loadCanvas, "BarSeries");
const AreaCanvas = onDemand(loadCanvas, "AreaSeries");
const DonutRing = onDemand(loadCanvas, "DonutRing");
// Fetched straight away, so a chart whose data arrives later draws without waiting
for (const canvas of [BarCanvas, AreaCanvas, DonutRing]) canvas.preload().catch(() => {});

const NoData = () => <EmptyState title="No data for this period" />;
const withFrame = (Canvas) => memo(({ height = 260, ...props }) =>
  props.data?.length ? <div style={{ height }}><Canvas height={height} {...props} /></div> : <NoData />);

// series: [{ key, name, color }]
export const BarSeries = withFrame(BarCanvas);
export const AreaSeries = withFrame(AreaCanvas);

// Share of a total as a donut with a ranked list
export const DonutChart = memo(({ data, nameKey, valueKey }) => {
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
        <DonutRing shown={shown} nameKey={nameKey} valueKey={valueKey} dim={dim} setActive={setActive} />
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
});

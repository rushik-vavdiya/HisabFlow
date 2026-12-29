import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { formatMoney, label } from "../../utils/format.js";
import { usePreferences } from "../../hooks/usePreferences.js";
import { useCountUp, useCountUpText } from "../../hooks/useMotion.js";

const BUTTONS = {
  primary: "bg-stone-900 text-canvas shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-stone-800 hover:shadow-lift",
  secondary: "border border-stone-200 bg-surface text-stone-800 shadow-xs hover:border-stone-300 hover:bg-stone-50",
  danger: "bg-[#c2401f] text-white hover:bg-[#a83618]",
  success: "bg-brand-600 text-white hover:bg-brand-500",
  ghost: "text-stone-600 hover:bg-stone-100 hover:text-stone-900",
  soft: "bg-brand-50 text-brand-700 hover:bg-brand-100",
};

export const Button = ({ variant = "primary", size = "md", loading, icon: Icon, children, className = "", ...props }) => (
  <button
    type="button"
    {...props}
    disabled={props.disabled || loading}
    className={`group/btn inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${size === "sm" ? "h-7 px-3 text-xs" : "h-9 px-4 text-[13px]"} ${BUTTONS[variant]} ${className}`}
  >
    {loading ? <Loader2 className="size-4 animate-spin" /> : Icon && <Icon className={`transition-transform duration-300 group-hover/btn:rotate-[-8deg] group-hover/btn:scale-110 ${size === "sm" ? "size-3.5" : "size-4"}`} strokeWidth={1.75} />}
    {children}
  </button>
);

export const IconButton = ({ icon: Icon, label: text, className = "", children, ...props }) => (
  <button type="button" aria-label={text} title={text} {...props}
    className={`relative inline-flex size-9 items-center justify-center rounded-full text-stone-600 transition-all duration-300 hover:bg-stone-100 hover:text-stone-900 active:scale-90 ${className}`}>
    <Icon className="size-[17px]" strokeWidth={1.75} />
    {children}
  </button>
);

export const Card = ({ title, subtitle, action, children, className = "" }) => (
  <section className={`surface min-w-0 p-5 sm:p-6 ${className}`}>
    {(title || action) && (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight text-stone-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-stone-500">{subtitle}</p>}
        </div>
        {action}
      </div>
    )}
    {children}
  </section>
);

export const PageHeader = ({ title, subtitle, back, children }) => (
  <div className="mb-7 flex flex-col gap-4 border-b border-stone-200 pb-6">
    {back && (
      <Link to={back.to} className="group inline-flex w-fit items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-stone-500 hover:text-stone-900">
        <ArrowLeft className="size-3.5 transition-transform duration-300 group-hover:-translate-x-1" /> {back.label}
      </Link>
    )}
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="display split-line text-[40px] text-stone-900 sm:text-[48px]"><span>{title}</span></h1>
        {subtitle && <p className="mt-2 animate-fade text-sm text-stone-500 [animation-delay:200ms]">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  </div>
);

const TONES = { income: "text-emerald-700", expense: "text-red-700", neutral: "text-stone-900", warn: "text-amber-700", inherit: "" };

export const Money = ({ value, tone = "neutral", className = "" }) => {
  const { privacy } = usePreferences();
  return <span className={`tabular-nums ${TONES[tone]} ${className}`}>{privacy ? "₹ ••••" : formatMoney(value)}</span>;
};

export const CountUp = ({ value }) => {
  const ref = useCountUpText(value, (n) => n.toLocaleString("en-IN"));
  return <span ref={ref} />;
};

export const AnimatedMoney = ({ value, tone = "neutral", className = "" }) => {
  const { privacy } = usePreferences();
  const ref = useCountUpText(privacy ? 0 : value, (n) => (privacy ? "₹ ••••" : formatMoney(n)));
  return <span ref={ref} className={`tabular-nums ${TONES[tone]} ${className}`} />;
};

const ICON_TONES = {
  income: "bg-emerald-50 text-emerald-700",
  expense: "bg-red-50 text-red-700",
  warn: "bg-amber-50 text-amber-700",
  neutral: "bg-brand-50 text-brand-600",
};

export const IconTile = ({ icon: Icon, tone = "neutral", className = "" }) => (
  <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-md ${ICON_TONES[tone] || ICON_TONES.neutral} ${className}`}>
    <Icon className="size-4" strokeWidth={1.75} />
  </span>
);

// Percentage change against a previous value
export const Trend = ({ current, previous, invert }) => {
  if (!previous) return null;
  const change = Math.round(((current - previous) / Math.abs(previous)) * 100);
  const good = invert ? change <= 0 : change >= 0;
  return (
    <span className={`font-mono text-[11px] ${good ? "text-emerald-700" : "text-red-700"}`}>
      {change >= 0 ? "+" : "−"}{Math.abs(change)}%
    </span>
  );
};

export const StatCard = ({ title, value, tone = "neutral", hint, raw, trend, to }) => {
  const body = (
    <>
      <p className="eyebrow">{title}</p>
      <div className="mt-3 flex flex-wrap items-baseline gap-2">
        <div className="text-[26px] font-medium leading-none tracking-tight text-stone-900">
          {!raw ? <AnimatedMoney value={value} tone={tone} /> : typeof value === "number" ? <CountUp value={value} /> : value}
        </div>
        {trend}
      </div>
      {hint && <p className="mt-2 text-xs text-stone-500">{hint}</p>}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-stone-900 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/stat:scale-x-100" />
    </>
  );
  const cls = "surface lift group/stat relative block min-w-0 overflow-hidden px-5 py-5";
  return to ? <Link to={to} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
};

const GREEN = "bg-emerald-600";
const AMBER = "bg-amber-500";
const RED = "bg-red-600";
const BLUE = "bg-sky-600";
const GREY = "bg-stone-400";

const BADGES = {
  paid: GREEN, active: GREEN, completed: GREEN, settled: GREEN, achieved: GREEN, income: GREEN, lent: GREEN, interest_received: GREEN,
  partial: AMBER, pending: GREY, unpaid: AMBER, draft: GREY, overdue: RED, expired: RED, cancelled: GREY, archived: GREY,
  closed: BLUE, holiday: BLUE, superseded: GREY, borrowed: RED, expense: RED, interest_payment: RED,
  transfer: BLUE, owner: GREEN, manager: BLUE, customer: GREEN, vendor: AMBER, both: BLUE,
  bank: BLUE, cash: GREEN, upi: BLUE, wallet: BLUE, credit_card: AMBER,
};

export const Badge = ({ status, children }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-medium text-stone-700">
    <span className={`size-1.5 shrink-0 rounded-full ${BADGES[status] || GREY}`} />
    {children || label(status)}
  </span>
);

export const Spinner = () => (
  <div className="flex justify-center py-16" role="status" aria-label="Loading"><Loader2 className="size-5 animate-spin text-stone-500" /></div>
);

export const PageSkeleton = () => (
  <div className="space-y-6" role="status" aria-label="Loading">
    <div className="skeleton h-12 w-72 rounded-lg" />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
    </div>
    <div className="skeleton h-80 rounded-xl" />
  </div>
);

export const EmptyState = ({ title, children }) => (
  <div className="animate-fade py-10 text-center">
    <p className="display mx-auto mb-1 text-2xl text-stone-400">—</p>
    <p className="font-display text-lg font-semibold text-stone-800">{title}</p>
    {children && <div className="mx-auto mt-1 max-w-sm text-[13px] text-stone-500">{children}</div>}
  </div>
);

export const Tabs = ({ tabs, value, onChange, className = "mb-5" }) => {
  const list = useRef(null);
  const [pill, setPill] = useState(null);

  // Slides the highlight under the selected tab
  useLayoutEffect(() => {
    const measure = () => {
      const active = list.current?.querySelector('[aria-selected="true"]');
      setPill(active ? { left: active.offsetLeft, width: active.offsetWidth } : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list.current);
    return () => observer.disconnect();
  }, [value, tabs.length]);

  return (
    <div className={`${className} max-w-full overflow-x-auto border-b border-stone-200`}>
      <div ref={list} role="tablist" className="relative inline-flex gap-5">
        {pill && <span className="absolute bottom-0 h-0.5 rounded-full bg-stone-900 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" style={pill} />}
        {tabs.map((tab) => (
          <button key={tab.value} type="button" role="tab" aria-selected={value === tab.value} onClick={() => onChange(tab.value)}
            className={`whitespace-nowrap py-2.5 text-[13px] font-medium transition-colors ${value === tab.value ? "text-stone-900" : "text-stone-500 hover:text-stone-900"}`}>
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export const Progress = ({ percent, tone = "bg-brand-500", className = "h-1.5" }) => (
  <div className={`overflow-hidden rounded-full bg-stone-100 ${className}`}>
    <div className={`h-full origin-left animate-grow-x rounded-full transition-[width] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${tone}`} style={{ width: `${Math.min(100, Math.max(0, percent || 0))}%` }} />
  </div>
);

export const Detail = ({ name, children }) => (
  <div className="min-w-0">
    <dt className="text-xs text-stone-500">{name}</dt>
    <dd className="mt-0.5 break-words text-[13px] font-medium text-stone-900">{children ?? "—"}</dd>
  </div>
);

export const Avatar = ({ name = "?", className = "size-8 text-[11px]" }) => {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700 ring-2 ring-canvas ${className}`}>{initials}</span>;
};

export const Ring = ({ percent, size = 120, stroke = 8, color = "var(--color-brand-500)", children }) => {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const value = useCountUp(Math.min(100, Math.max(0, percent || 0)), 1100);
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-stone-100)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (value / 100) * c} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
};

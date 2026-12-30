import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { CalendarClock, ChevronLeft, ChevronRight, CreditCard, FileText, Handshake, Receipt, Repeat } from "lucide-react";

import { Badge, Button, Card, EmptyState, IconButton, IconTile, Money, PageHeader, StatCard } from "../../components/common/ui.jsx";
import { fetchCalendar } from "../../features/planning/planningSlice.js";
import { useDataChanged } from "../../hooks/useApp.js";
import { currentMonth, formatCompact, formatDate, label, shiftMonth, todayInput } from "../../utils/format.js";

const KINDS = {
  bill: { icon: Receipt, dot: "bg-amber-500" },
  emi: { icon: CalendarClock, dot: "bg-brand-600" },
  invoice: { icon: FileText, dot: "bg-emerald-500" },
  recurring: { icon: Repeat, dot: "bg-sky-500" },
  card: { icon: CreditCard, dot: "bg-rose-500" },
  lending: { icon: Handshake, dot: "bg-violet-500" },
};

export const CalendarPage = () => {
  const dispatch = useDispatch();
  const calendar = useSelector((state) => state.planning.calendar);
  const [month, setMonth] = useState(currentMonth());
  const [day, setDay] = useState(todayInput());
  const load = useCallback(() => dispatch(fetchCalendar(month)), [dispatch, month]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);

  const data = calendar?.month === month ? calendar : { events: [], actual: {}, totals: {} };
  const start = dayjs(`${month}-01`);
  const offset = (start.day() + 6) % 7;
  const cells = [...Array(offset).fill(null), ...Array.from({ length: start.daysInMonth() }, (_, i) => start.add(i, "day").format("YYYY-MM-DD"))];
  const byDay = {};
  for (const e of data.events) (byDay[e.date] ||= []).push(e);
  const selected = day.startsWith(month) ? day : `${month}-01`;
  const today = todayInput();

  return (
    <>
      <PageHeader title="Calendar" subtitle="Bills, EMIs, invoices, lending and recurring items on one timeline">
        <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-surface p-1">
          <IconButton icon={ChevronLeft} label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} />
          <span className="w-32 text-center text-sm font-semibold text-stone-900">{start.format("MMMM YYYY")}</span>
          <IconButton icon={ChevronRight} label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} />
        </div>
        <Button variant="secondary" onClick={() => { setMonth(currentMonth()); setDay(today); }}>Today</Button>
      </PageHeader>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard title="Scheduled inflow" value={data.totals.inflow} tone="income" />
        <StatCard title="Scheduled outflow" value={data.totals.outflow} tone="expense" />
        <StatCard title="Events this month" raw value={data.events.length} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card>
          <div className="mb-3 flex flex-wrap gap-4 text-xs text-stone-500">
            {Object.entries(KINDS).map(([kind, k]) => <span key={kind} className="inline-flex items-center gap-1.5"><span className={`size-2 rounded-full ${k.dot}`} />{kind === "emi" ? "EMI" : kind === "lending" ? "Lend & borrow" : label(kind)}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wider text-stone-400 sm:gap-1.5">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {cells.map((date, i) => {
              if (!date) return <div key={`blank-${i}`} />;
              const events = byDay[date] || [];
              const spent = data.actual[date]?.expense || 0;
              return (
                <button key={date} type="button" onClick={() => setDay(date)} aria-label={formatDate(date)} aria-pressed={date === selected}
                  className={`flex min-h-14 flex-col items-start gap-1 rounded-xl border p-1.5 text-left transition sm:min-h-24 sm:p-2 ${date === selected ? "border-ink bg-stone-50" : "border-stone-200 hover:border-stone-400"}`}>
                  <span className={`inline-flex size-6 items-center justify-center rounded-md font-mono text-xs ${date === today ? "bg-brand-600 text-white" : "text-stone-700"}`}>{Number(date.slice(8))}</span>
                  <span className="flex flex-wrap gap-0.5">{events.slice(0, 4).map((e) => <span key={e.id} className={`size-1.5 rounded-full ${KINDS[e.kind].dot} ${e.settled ? "opacity-30" : ""}`} />)}</span>
                  {events[0] && <span className="hidden w-full truncate text-[10px] text-stone-500 md:block">{events[0].name}</span>}
                  {spent > 0 && <span className="mt-auto hidden text-[10px] font-medium text-red-600 sm:block">−{formatCompact(spent)}</span>}
                </button>
              );
            })}
          </div>
        </Card>

        <Card title={formatDate(selected)} subtitle={data.actual[selected] ? <>Income <Money value={data.actual[selected].income} tone="income" /> · Spent <Money value={data.actual[selected].expense} tone="expense" /></> : "No recorded activity"}>
          {(byDay[selected] || []).length === 0 ? <EmptyState title="Nothing scheduled" /> : (
            <ul>
              {byDay[selected].map((e) => (
                <li key={e.id}>
                  <Link to={e.link} className="flex items-center gap-3 border-b border-stone-100 py-2.5 hover:bg-stone-50">
                    <IconTile icon={KINDS[e.kind].icon} tone={e.direction === "in" ? "income" : "neutral"} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-stone-900">{e.name}</p>
                      <p className="text-xs text-stone-500">{e.kind === "emi" ? "EMI" : e.kind === "lending" ? "Lend & borrow" : label(e.kind)}</p>
                    </div>
                    <div className="text-right">
                      <Money value={e.amount} tone={e.direction === "in" ? "income" : "expense"} className="block text-sm font-semibold" />
                      {e.settled && <Badge status="paid" />}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
};

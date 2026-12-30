import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight, BellRing, Check, MessageCircle } from "lucide-react";

import { Avatar, Button, Card, EmptyState, Money, PageHeader, StatCard, Tabs } from "../../components/common/ui.jsx";
import { SearchInput } from "../../components/forms/Field.jsx";
import { fetchLending } from "../../features/lending/lendingSlice.js";
import { useCan, useDataChanged, useDebounced } from "../../hooks/useApp.js";
import { formatShortDate, relativeDay } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";
import { whatsappLink } from "./reminder.js";
import { SmsButton } from "./SmsButton.jsx";

const LendingEntryForm = dialog(() => import("./LendingForms.jsx"), "LendingEntryForm");

const TABS = [
  { value: "all", label: "All" },
  { value: "receive", label: "You'll get" },
  { value: "pay", label: "You'll pay" },
  { value: "due", label: "Due this week" },
  { value: "settled", label: "Settled" },
];

const SIDE = {
  receive: { text: "You'll get", tone: "income" },
  pay: { text: "You'll pay", tone: "expense" },
  settled: { text: "Settled", tone: "neutral" },
};

const PersonRow = ({ person, canRecord, gateway, onSettle }) => {
  const side = SIDE[person.status];
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
      <Link to={`/lending/${person.id}`} className="group flex min-w-0 flex-1 basis-36 items-center gap-3">
        <Avatar name={person.name} className="size-10 text-xs" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-stone-900 group-hover:underline">{person.name}</span>
          <span className={`block text-xs ${person.overdue ? "font-semibold text-red-700" : "text-stone-500"}`}>
            {person.dueDate ? <><BellRing className="mr-1 inline size-3 align-[-1px]" />{formatShortDate(person.dueDate)} · {relativeDay(person.dueDate)}</> : person.phone || "No reminder set"}
          </span>
        </span>
      </Link>
      <div className="ml-auto text-right">
        <Money value={Math.abs(person.balance)} tone={side.tone} className="block text-[15px] font-semibold" />
        <span className="text-xs text-stone-500">{side.text}</span>
      </div>
      {/* Takes its own line on phones so the buttons stay easy to tap */}
      <div className="flex w-full justify-end gap-2 sm:w-72">
        {person.status === "receive" && (
          <a href={whatsappLink(person)} target="_blank" rel="noreferrer"
            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-stone-200 bg-surface px-3 text-xs font-medium text-stone-800 hover:bg-stone-50">
            <MessageCircle className="size-3.5" /> WhatsApp
          </a>
        )}
        {person.status === "receive" && canRecord && <SmsButton party={person} gateway={gateway} />}
        {person.status !== "settled" && canRecord && <Button size="sm" variant="soft" icon={Check} onClick={() => onSettle(person)}>Settle</Button>}
      </div>
    </li>
  );
};

export const LendingPage = () => {
  const dispatch = useDispatch();
  const can = useCan();
  const list = useSelector((state) => state.lending.list);
  const error = useSelector((state) => state.lending.error);
  const [view, setView] = useState("all");
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const [entry, setEntry] = useState(null);

  const load = useCallback(() => dispatch(fetchLending({ view, search: term })), [dispatch, view, term]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);
  const totals = list.totals || {};

  return (
    <>
      <PageHeader title="Lend & borrow" subtitle="Money you gave, money you took, and when to settle it">
        {can("record") && <>
          <Button icon={ArrowUpRight} onClick={() => setEntry({ kind: "gave" })}>I gave money</Button>
          <Button variant="secondary" icon={ArrowDownLeft} onClick={() => setEntry({ kind: "got" })}>I got money</Button>
        </>}
      </PageHeader>
      {/* Smaller figures on phones so two cards fit side by side */}
      <div className="mb-6 grid grid-cols-2 gap-3 max-sm:[&>*]:px-3.5 max-sm:[&_.leading-none]:text-lg xl:grid-cols-4">
        <StatCard title="You'll get" value={totals.receive} tone="income" />
        <StatCard title="You'll pay" value={totals.pay} tone="expense" />
        <StatCard title="Net" value={totals.net} hint={`${totals.openCount || 0} open`} />
        <StatCard title="Overdue" value={totals.overdue} tone="warn" hint={`${totals.overdueCount || 0} past the date`} />
      </div>
      <Tabs value={view} onChange={setView} tabs={TABS} />
      <Card>
        <SearchInput placeholder="Search by name or phone" aria-label="Search people" value={search} onChange={(e) => setSearch(e.target.value)} />
        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
        {list.items.length === 0 ? (
          <EmptyState title={term || view !== "all" ? "No one matches" : "Nothing recorded yet"}>
            {!term && view === "all" && "Tap “I gave money” or “I got money” to start your first entry."}
          </EmptyState>
        ) : (
          <ul className="mt-2 divide-y divide-stone-100">
            {list.items.map((person) => <PersonRow key={person.id} person={person} canRecord={can("record")} gateway={list.smsAvailable}
              onSettle={(p) => setEntry({ party: p, kind: p.balance > 0 ? "got" : "gave", settle: true })} />)}
          </ul>
        )}
      </Card>
      {entry && <LendingEntryForm {...entry} onClose={() => setEntry(null)} onSaved={load} />}
    </>
  );
};

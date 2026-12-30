import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Download, Minus, Plus, Repeat, SlidersHorizontal, Upload, X } from "lucide-react";

import { Button, Card, PageHeader, StatCard } from "../../components/common/ui.jsx";
import { SearchInput, Select, inputClass } from "../../components/forms/Field.jsx";
import { Pagination } from "../../components/tables/DataTable.jsx";
import { TransactionTable } from "../../components/tables/TransactionTable.jsx";
import { fetchTransactions, transactionApi } from "../../features/transactions/transactionSlice.js";
import { runAction, useCan, useDataChanged, useDebounced, useFeature, useLookups } from "../../hooks/useApp.js";
import { PAYMENT_METHODS, TRANSACTION_TYPES } from "../../utils/constants.js";
import { toPaise } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const TransactionForm = dialog(() => import("../../components/forms/TransactionForm.jsx"), "TransactionForm");
const TransactionDetails = dialog(() => import("./TransactionDetails.jsx"), "TransactionDetails");
const ImportModal = dialog(() => import("./ImportModal.jsx"), "ImportModal");

const TITLES = { income: "Income", expense: "Expenses" };
const SUBTITLES = { income: "Money coming into this workspace", expense: "Where your money is going" };
const INITIAL = { page: 1, hideReversed: "true", sort: "-date" };

// Shared list for all transactions, income and expenses
export const TransactionsPage = ({ kind }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const can = useCan();
  const hasFeature = useFeature();
  const [params, setParams] = useSearchParams();
  const { accountOptions, categoryNames } = useLookups();
  const list = useSelector((state) => state.transactions.list);
  const [filters, setFilters] = useState(INITIAL);
  const [search, setSearch] = useState("");
  const [amounts, setAmounts] = useState({ min: "", max: "" });
  const [showFilters, setShowFilters] = useState(false);
  const [tags, setTags] = useState([]);
  const [adding, setAdding] = useState(null);
  const [importing, setImporting] = useState(false);
  const selected = params.get("id");
  const setSelected = useCallback((id) => setParams(id ? { id } : {}, { replace: true }), [setParams]);
  const openTransaction = useCallback((t) => setSelected(t.id), [setSelected]);

  const debouncedSearch = useDebounced(search);
  const debouncedAmounts = useDebounced(amounts, 400);
  const query = {
    ...filters,
    search: debouncedSearch,
    classification: kind,
    minAmount: Number.isFinite(toPaise(debouncedAmounts.min)) ? toPaise(debouncedAmounts.min) : undefined,
    maxAmount: Number.isFinite(toPaise(debouncedAmounts.max)) ? toPaise(debouncedAmounts.max) : undefined,
  };
  const queryKey = JSON.stringify(query);

  const loadList = useCallback(() => { dispatch(fetchTransactions(JSON.parse(queryKey))); }, [dispatch, queryKey]);
  const loadTags = useCallback(() => { transactionApi.tags().then(setTags).catch(() => {}); }, []);
  const load = useCallback(() => { loadList(); loadTags(); }, [loadList, loadTags]);
  useEffect(() => { loadList(); }, [loadList]);
  useEffect(() => { loadTags(); }, [loadTags]);
  useDataChanged(load);

  const set = (key) => (e) => setFilters({ ...filters, [key]: e.target.value, page: 1 });
  const activeCount = Object.entries(filters).filter(([k, v]) => v && INITIAL[k] !== v && k !== "page").length + (amounts.min ? 1 : 0) + (amounts.max ? 1 : 0);
  const reset = () => { setFilters(INITIAL); setSearch(""); setAmounts({ min: "", max: "" }); };
  const value = (key) => filters[key] || "";

  return (
    <>
      <PageHeader title={TITLES[kind] || "Transactions"} subtitle={SUBTITLES[kind] || "Every money movement in this workspace"}>
        {kind === "expense" && can("manage") && <Button variant="secondary" icon={Repeat} onClick={() => navigate("/recurring")}>Recurring</Button>}
        {can("reports") && hasFeature("import_export") && <Button variant="secondary" icon={Download} onClick={() => runAction(() => transactionApi.exportCsv({ ...query, page: undefined }), "CSV downloaded")}>Export</Button>}
        {can("manage") && !kind && hasFeature("import_export") && <Button variant="secondary" icon={Upload} onClick={() => setImporting(true)}>Import</Button>}
        {can("record") && (!kind || kind === "income") && <Button variant={kind ? "primary" : "success"} icon={Plus} onClick={() => setAdding("income")}>Add income</Button>}
        {can("record") && (!kind || kind === "expense") && <Button icon={kind ? Plus : Minus} onClick={() => setAdding("expense")}>Add expense</Button>}
      </PageHeader>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {kind !== "expense" && <StatCard title="Income" value={list.totals.income} tone="income" />}
        {kind !== "income" && <StatCard title="Expenses" value={list.totals.expense} tone="expense" />}
        {!kind && <StatCard title="Net" value={(list.totals.income || 0) - (list.totals.expense || 0)} />}
        {kind && <StatCard title="Transactions" raw value={list.total} />}
        {kind && <StatCard title="Average" value={list.total ? Math.round((list.totals[kind] || 0) / list.total) : 0} />}
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap gap-2">
          <SearchInput className="min-w-52 flex-1" placeholder="Search description, category, payee or tag…" aria-label="Search" value={search}
            onChange={(e) => { setSearch(e.target.value); setFilters((f) => ({ ...f, page: 1 })); }} />
          <Select aria-label="Sort" className="w-auto!" value={filters.sort} onChange={set("sort")} options={[
            { value: "-date", label: "Newest first" }, { value: "date", label: "Oldest first" },
            { value: "-amount", label: "Highest amount" }, { value: "amount", label: "Lowest amount" },
          ]} />
          <Button variant={showFilters ? "soft" : "secondary"} icon={SlidersHorizontal} onClick={() => setShowFilters(!showFilters)}>
            Filters{activeCount > 0 && ` (${activeCount})`}
          </Button>
          {(activeCount > 0 || search) && <Button variant="ghost" icon={X} onClick={reset}>Clear</Button>}
        </div>
        {showFilters && (
          <div className="mb-4 grid animate-pop gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-3 sm:grid-cols-2 lg:grid-cols-4">
            {!kind && <Select aria-label="Type" options={TRANSACTION_TYPES} placeholder="All types" value={value("type")} onChange={set("type")} />}
            {!kind && <Select aria-label="Direction" options={[{ value: "in", label: "Credit (in)" }, { value: "out", label: "Debit (out)" }]} placeholder="Credit & debit" value={value("direction")} onChange={set("direction")} />}
            <Select aria-label="Account" options={accountOptions} placeholder="All accounts" value={value("account")} onChange={set("account")} />
            <Select aria-label="Category" options={[...new Set(kind ? categoryNames(kind) : [...categoryNames("income"), ...categoryNames("expense")])].map((c) => ({ value: c, label: c }))} placeholder="All categories" value={value("category")} onChange={set("category")} />
            <Select aria-label="Payment method" options={PAYMENT_METHODS} placeholder="All methods" value={value("paymentMethod")} onChange={set("paymentMethod")} />
            <Select aria-label="Tag" options={tags.map((t) => ({ value: t, label: `#${t}` }))} placeholder="All tags" value={value("tag")} onChange={set("tag")} />
            <input type="date" aria-label="From date" className={inputClass} value={value("from")} onChange={set("from")} />
            <input type="date" aria-label="To date" className={inputClass} value={value("to")} onChange={set("to")} />
            <input inputMode="decimal" placeholder="Min ₹" aria-label="Minimum amount" className={inputClass} value={amounts.min} onChange={(e) => { setAmounts({ ...amounts, min: e.target.value }); setFilters((f) => ({ ...f, page: 1 })); }} />
            <input inputMode="decimal" placeholder="Max ₹" aria-label="Maximum amount" className={inputClass} value={amounts.max} onChange={(e) => { setAmounts({ ...amounts, max: e.target.value }); setFilters((f) => ({ ...f, page: 1 })); }} />
            <label className="flex items-center gap-2 px-1 text-sm text-stone-600">
              <input type="checkbox" className="size-4 accent-brand-600" checked={filters.hideReversed === "false"}
                onChange={(e) => setFilters({ ...filters, hideReversed: e.target.checked ? "false" : "true", page: 1 })} /> Show reversals
            </label>
          </div>
        )}
        <TransactionTable rows={list.items} onSelect={openTransaction} />
        <Pagination {...list} onChange={(page) => setFilters({ ...filters, page })} />
      </Card>

      {adding && <TransactionForm open type={adding} onClose={() => setAdding(null)} onSaved={load} />}
      {importing && <ImportModal onClose={() => setImporting(false)} onSaved={load} />}
      {selected && <TransactionDetails key={selected} id={selected} onClose={() => setSelected(null)} onChanged={load} />}
    </>
  );
};

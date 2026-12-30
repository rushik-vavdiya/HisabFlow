import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";

import { Badge, Button, Card, Money, PageHeader, StatCard, Tabs } from "../../components/common/ui.jsx";
import { DataTable, Pagination } from "../../components/tables/DataTable.jsx";
import { SearchInput, Select } from "../../components/forms/Field.jsx";
import { fetchBills } from "../../features/bills/billSlice.js";
import { useCan, useDataChanged, useDebounced } from "../../hooks/useApp.js";
import { BILL_TYPES, options } from "../../utils/constants.js";
import { formatDate, label, relativeDay } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const BillForm = dialog(() => import("./BillForms.jsx"), "BillForm");
const PayBillForm = dialog(() => import("./BillForms.jsx"), "PayBillForm");

export const BillsPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const can = useCan();
  const list = useSelector((state) => state.bills.list);
  const [filters, setFilters] = useState({ status: "", type: "", page: 1 });
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState(null);

  const load = useCallback(() => dispatch(fetchBills({ ...filters, search: term })), [dispatch, filters, term]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);
  const update = (patch) => setFilters({ ...filters, page: 1, ...patch });
  const totals = list.totals || {};

  return (
    <>
      <PageHeader title="Bills" subtitle="Track due dates and payments">
        {can("record") && <Button icon={Plus} onClick={() => setCreating(true)}>Create bill</Button>}
      </PageHeader>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard title="Outstanding" value={totals.outstanding} hint={`${totals.openCount || 0} open bills`} />
        <StatCard title="Due in 7 days" value={totals.dueSoon} tone="warn" />
        <StatCard title="Overdue" value={totals.overdue} tone="expense" />
      </div>
      <Tabs value={filters.status} onChange={(status) => update({ status })} tabs={[{ value: "", label: "All" }, ...options(["unpaid", "partial", "overdue", "paid", "cancelled"])]} />
      <Card>
        <div className="mb-4 flex flex-wrap gap-2">
          <SearchInput className="min-w-52 flex-1" placeholder="Search bills" aria-label="Search bills" value={search} onChange={(e) => { setSearch(e.target.value); update({}); }} />
          <Select aria-label="Bill type" className="w-auto!" options={BILL_TYPES} placeholder="All types" value={filters.type} onChange={(e) => update({ type: e.target.value })} />
        </div>
        <DataTable rows={list.items} onRowClick={(b) => navigate(`/bills/${b.id}`)} empty="No bills found" columns={[
          { key: "name", header: "Bill", render: (b) => <div><p className="font-medium text-stone-900">{b.name}</p><p className="text-xs text-stone-500">{label(b.type)}{b.vendor && ` · ${b.vendor}`}</p></div> },
          { key: "dueDate", header: "Due", render: (b) => <div className="whitespace-nowrap"><p>{formatDate(b.dueDate)}</p>{["unpaid", "partial"].includes(b.status) && <p className="text-xs text-stone-500">{relativeDay(b.dueDate)}</p>}</div> },
          { key: "status", header: "Status", render: (b) => <Badge status={b.displayStatus} /> },
          { key: "amount", header: "Amount", align: "right", render: (b) => <Money value={b.amount} /> },
          { key: "remaining", header: "Remaining", align: "right", render: (b) => <Money value={b.remainingAmount} className="font-semibold" /> },
          { key: "pay", header: "", align: "right", render: (b) => can("record") && ["unpaid", "partial"].includes(b.status) && (
            <Button size="sm" variant="soft" onClick={(e) => { e.stopPropagation(); setPaying(b); }}>Pay</Button>
          ) },
        ]} />
        <Pagination {...list} onChange={(page) => setFilters({ ...filters, page })} />
      </Card>
      {creating && <BillForm onClose={() => setCreating(false)} onSaved={load} />}
      {paying && <PayBillForm bill={paying} onClose={() => setPaying(null)} onSaved={load} />}
    </>
  );
};

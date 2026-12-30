import { useCallback, useEffect, useState } from "react";
import { useDataChanged } from "../../hooks/useApp.js";
import { useDispatch, useSelector } from "react-redux";
import { NavLink, useSearchParams } from "react-router-dom";
import { Badge, Button, Card, Money, PageHeader, Tabs } from "../../components/common/ui.jsx";
import { DataTable, Pagination } from "../../components/tables/DataTable.jsx";
import { LoanPaymentTable } from "../../components/tables/ScheduleTable.jsx";
import { Select } from "../../components/forms/Field.jsx";
import { fetchEmiHistory, fetchEmis } from "../../features/emi/emiSlice.js";
import { fetchLoans } from "../../features/loans/loanSlice.js";
import { formatDate } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const EmiPaymentModal = dialog(() => import("./EmiPaymentModal.jsx"), "EmiPaymentModal");

const VIEWS = [
  ["upcoming", "Upcoming"], ["today", "Due today"], ["overdue", "Overdue"], ["partial", "Partially paid"],
  ["paid", "Paid"], ["next7", "Next 7 days"], ["next30", "Next 30 days"],
];

const EmiNav = () => (
  <div className="flex gap-1 rounded-lg border border-stone-200 bg-stone-100 p-1">
    {[["/emi", "Overview"], ["/emi/upcoming", "Upcoming"], ["/emi/history", "History"]].map(([to, text]) => (
      <NavLink key={to} to={to} end className={({ isActive }) => `flex h-7 items-center rounded-md px-3 text-[13px] font-medium transition-colors ${isActive ? "bg-surface text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"}`}>{text}</NavLink>
    ))}
  </div>
);

const LoanFilter = ({ value, onChange }) => {
  const dispatch = useDispatch();
  const loans = useSelector((state) => state.loans.list);
  useEffect(() => { dispatch(fetchLoans({})); }, [dispatch]);
  return <Select aria-label="Loan" className="mb-4 sm:max-w-xs" placeholder="All loans" value={value} onChange={(e) => onChange(e.target.value)} options={loans.map((l) => ({ value: l.id, label: l.name }))} />;
};

export const EmiPage = ({ upcomingOnly }) => {
  const dispatch = useDispatch();
  const [params, setParams] = useSearchParams();
  const list = useSelector((state) => state.emi.list);
  const view = upcomingOnly ? "upcoming" : params.get("view") || "next30";
  const [loan, setLoan] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);

  const load = useCallback(() => dispatch(fetchEmis({ view, loan, page })), [dispatch, view, loan, page]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);

  return (
    <>
      <PageHeader title={upcomingOnly ? "Upcoming EMIs" : "EMI management"} subtitle="Pay or collect installments across all loans"><EmiNav /></PageHeader>
      {!upcomingOnly && (
        <Tabs value={view} onChange={(v) => { setPage(1); setParams({ view: v }); }}
          tabs={VIEWS.map(([value, text]) => ({ value, label: `${text} (${list.counts?.[value] ?? 0})` }))} />
      )}
      <Card>
        <LoanFilter value={loan} onChange={(id) => { setLoan(id); setPage(1); }} />
        <DataTable rows={list.items} empty="No EMIs here" columns={[
          { key: "loan", header: "Loan", render: (i) => <div><p className="font-medium">{i.loan?.name}</p><p className="text-xs text-stone-500">EMI #{i.number} · {i.loan?.partyName}</p></div> },
          { key: "dueDate", header: "Due", render: (i) => formatDate(i.dueDate) },
          { key: "status", header: "Status", render: (i) => <Badge status={i.status} /> },
          { key: "principal", header: "Principal", align: "right", render: (i) => <Money value={i.principalComponent} /> },
          { key: "interest", header: "Interest", align: "right", render: (i) => <Money value={i.interestComponent} /> },
          { key: "remaining", header: "Remaining", align: "right", render: (i) => <Money value={i.remainingAmount} /> },
          { key: "action", header: "", align: "right", render: (i) => (
            <Button size="sm" variant={i.status === "paid" ? "secondary" : "primary"} onClick={() => setSelected(i.id)}>
              {i.status === "paid" ? "View" : i.loan?.type === "lent" ? "Collect" : "Pay"}
            </Button>
          ) },
        ]} />
        <Pagination {...list} onChange={setPage} />
      </Card>
      {selected && <EmiPaymentModal id={selected} onClose={() => setSelected(null)} onSaved={load} />}
    </>
  );
};

export const EmiHistoryPage = () => {
  const dispatch = useDispatch();
  const history = useSelector((state) => state.emi.history);
  const [loan, setLoan] = useState("");
  const [page, setPage] = useState(1);
  const load = useCallback(() => dispatch(fetchEmiHistory({ loan, page })), [dispatch, loan, page]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);

  return (
    <>
      <PageHeader title="EMI history" subtitle="Every loan payment and collection"><EmiNav /></PageHeader>
      <Card>
        <LoanFilter value={loan} onChange={(id) => { setLoan(id); setPage(1); }} />
        <LoanPaymentTable rows={history.items} showLoan />
        <Pagination {...history} onChange={setPage} />
      </Card>
    </>
  );
};

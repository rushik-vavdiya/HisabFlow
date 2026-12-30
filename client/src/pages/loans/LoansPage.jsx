import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";

import { Badge, Button, Card, Money, PageHeader, Progress, StatCard, Tabs } from "../../components/common/ui.jsx";
import { DataTable } from "../../components/tables/DataTable.jsx";
import { SearchInput } from "../../components/forms/Field.jsx";
import { fetchLoanOverview, fetchLoans } from "../../features/loans/loanSlice.js";
import { useCan, useDataChanged } from "../../hooks/useApp.js";
import { formatDate, formatMoney } from "../../utils/format.js";

const FILTERS = [
  { value: "all", label: "All" }, { value: "active", label: "Active" }, { value: "completed", label: "Completed" },
  { value: "overdue", label: "Overdue" }, { value: "borrowed", label: "Borrowed" }, { value: "lent", label: "Lent" },
];

export const LoansPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const can = useCan();
  const { list, overview } = useSelector((state) => state.loans);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [side, setSide] = useState("borrowed");

  const load = useCallback(() => {
    dispatch(fetchLoanOverview());
    const params = { search };
    if (["borrowed", "lent"].includes(filter)) params.type = filter;
    else if (filter !== "all") params.status = filter;
    dispatch(fetchLoans(params));
  }, [dispatch, filter, search]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);

  const summary = overview?.[side];
  const lent = side === "lent";

  return (
    <>
      <PageHeader title="Loans" subtitle="Borrowed and lent money, each tracked separately">
        {can("manage") && <Button icon={Plus} onClick={() => navigate("/loans/create")}>New loan</Button>}
      </PageHeader>

      {summary && (
        <div className="mb-6">
          <Tabs value={side} onChange={setSide} tabs={[{ value: "borrowed", label: "Borrowed overview" }, { value: "lent", label: "Lent overview" }]} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title={lent ? "Total lent" : "Total borrowed"} value={summary.originalAmount} />
            <StatCard title="Outstanding principal" value={summary.outstandingPrincipal} tone={lent ? "income" : "expense"} />
            <StatCard title={lent ? "Monthly collections" : "Monthly EMI obligations"} value={summary.monthlyEmi} />
            <StatCard title={lent ? "Interest received" : "Interest paid"} value={summary.interestPaid} />
            <StatCard title="Remaining interest estimate" value={summary.remainingInterest} />
            <StatCard title="Overdue EMIs" value={summary.overdueAmount} tone="expense" hint={`${summary.overdueCount} overdue`} />
            <StatCard title="Active / completed" raw value={`${summary.activeCount} / ${summary.completedCount}`} />
            <StatCard title="Next upcoming EMI" raw value={overview.nextEmi ? formatMoney(overview.nextEmi.remainingAmount) : "None"}
              hint={overview.nextEmi && `${overview.nextEmi.loan?.name} · ${formatDate(overview.nextEmi.dueDate)}`} />
          </div>
        </div>
      )}

      <Tabs tabs={FILTERS} value={filter} onChange={setFilter} />
      <Card>
        <SearchInput className="mb-4 sm:max-w-xs" placeholder="Search loans" aria-label="Search loans" value={search} onChange={(e) => setSearch(e.target.value)} />
        <DataTable rows={list} onRowClick={(l) => navigate(`/loans/${l.id}`)} empty="No loans found" columns={[
          { key: "name", header: "Loan", render: (l) => <div><Link to={`/loans/${l.id}`} className="font-medium" onClick={(e) => e.stopPropagation()}>{l.name}</Link><p className="text-xs text-stone-500">{l.partyName} · {l.interestRate}%</p></div> },
          { key: "type", header: "Type", render: (l) => <Badge status={l.type} /> },
          { key: "status", header: "Status", render: (l) => <Badge status={l.overdueCount ? "overdue" : l.status} /> },
          { key: "emi", header: "EMI", align: "right", render: (l) => <Money value={l.emiAmount} /> },
          { key: "remaining", header: "Outstanding", align: "right", render: (l) => <Money value={l.remainingPrincipal} /> },
          { key: "next", header: "Next due", render: (l) => formatDate(l.nextPaymentDate) },
          { key: "progress", header: "Repaid", render: (l) => <div className="w-24"><Progress percent={l.progress} /><span className="text-xs text-stone-500">{l.progress}%</span></div> },
        ]} />
      </Card>
    </>
  );
};

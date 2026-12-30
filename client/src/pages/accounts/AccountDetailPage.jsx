import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch } from "react-redux";
import { Badge, Button, Card, Detail, EmptyState, Money, PageHeader, PageSkeleton } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";
import { AreaSeries, COLORS } from "../../components/charts/Charts.jsx";
import { DataTable } from "../../components/tables/DataTable.jsx";
import { inputClass } from "../../components/forms/Field.jsx";
import { accountApi, fetchAccounts } from "../../features/accounts/accountSlice.js";
import { runAction, useCan, useLoader, useDataChanged } from "../../hooks/useApp.js";
import { formatDate, formatShortDate, label, toInputDate, typeLabel } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const AccountForm = dialog(() => import("../../components/forms/AccountForms.jsx"), "AccountForm");
const FundsForm = dialog(() => import("../../components/forms/AccountForms.jsx"), "FundsForm");
const ReconcileForm = dialog(() => import("../../components/forms/AccountForms.jsx"), "ReconcileForm");
const TransferForm = dialog(() => import("../../components/forms/AccountForms.jsx"), "TransferForm");

export const AccountDetailPage = () => {
  const { id } = useParams();
  const can = useCan();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [range, setRange] = useState({ from: "", to: "" });
  const [modal, setModal] = useState(null);
  const { data, error, reload } = useLoader(() => accountApi.statement(id, range), [id, range.from, range.to]);
  useDataChanged(reload);

  if (error) return <EmptyState title={error} />;
  if (!data) return <PageSkeleton />;
  const { account } = data;
  const isCard = account.type === "credit_card";
  const saved = () => { reload(); dispatch(fetchAccounts()); };
  const close = () => setModal(null);
  const trend = Object.values(Object.fromEntries(data.rows.map((r) => [toInputDate(r.date), { date: toInputDate(r.date), balance: r.runningBalance }])));

  const archive = async () => {
    if (await confirmAction("Archive this account?") && await runAction(() => accountApi.update(id, { isArchived: true }), "Account archived")) {
      dispatch(fetchAccounts());
      navigate("/accounts");
    }
  };

  return (
    <>
      <PageHeader back={{ to: "/accounts", label: "Accounts" }} title={account.name} subtitle={`${label(account.type)}${account.institution ? ` · ${account.institution}` : ""}`}>
        {!isCard && can("record") && <>
          <Button variant="secondary" onClick={() => setModal("deposit")}>Deposit</Button>
          <Button variant="secondary" onClick={() => setModal("withdraw")}>Withdraw</Button>
          <Button variant="secondary" onClick={() => setModal("transfer")}>Transfer</Button>
        </>}
        {can("manage") && <>
          <Button variant="secondary" onClick={() => setModal("reconcile")}>Reconcile</Button>
          <Button variant="secondary" onClick={() => setModal("edit")}>Edit</Button>
          {account.balance === 0 && <Button variant="ghost" onClick={archive}>Archive</Button>}
        </>}
      </PageHeader>

      <div className="mb-6 grid gap-3 lg:grid-cols-3">
        <section className="surface p-5">
          <p className="eyebrow">{isCard ? "Outstanding" : "Current balance"}</p>
          <Money value={isCard ? account.outstanding : account.balance} tone={isCard ? "expense" : "neutral"} className="mt-2 block text-3xl font-semibold tracking-tight" />
          <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-stone-200 pt-4">
            <Detail name="Opening balance"><Money value={Math.abs(account.openingBalance)} /></Detail>
            <Detail name="Account number">{account.accountNumber || "—"}</Detail>
            {isCard && <Detail name="Available limit"><Money value={account.availableLimit} /></Detail>}
          </dl>
        </section>
        <Card title="Balance trend" className="lg:col-span-2">
          <AreaSeries height={180} data={trend} xKey="date" formatX={formatShortDate} series={[{ key: "balance", name: "Balance", color: COLORS.accent }]} />
        </Card>
      </div>

      <Card title="Statement" action={
        <div className="flex gap-2">
          <input type="date" aria-label="From" className={inputClass} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
          <input type="date" aria-label="To" className={inputClass} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        </div>
      }>
        <p className="mb-3 text-sm text-stone-500">Opening <Money value={data.openingBalance} /> · Closing <Money value={data.closingBalance} /></p>
        <DataTable rows={[...data.rows].reverse()} columns={[
          { key: "date", header: "Date", render: (r) => formatDate(r.date) },
          { key: "description", header: "Details", render: (r) => r.description || r.category },
          { key: "type", header: "Type", render: (r) => <Badge status={r.type}>{typeLabel(r)}</Badge> },
          { key: "change", header: "Change", align: "right", render: (r) => <Money value={r.change} tone={r.change >= 0 ? "income" : "expense"} /> },
          { key: "runningBalance", header: "Balance", align: "right", render: (r) => <Money value={r.runningBalance} /> },
        ]} />
      </Card>

      {account.reconciliations.length > 0 && (
        <Card title="Reconciliations" className="mt-6">
          <DataTable rows={account.reconciliations} columns={[
            { key: "date", header: "Date", render: (r) => formatDate(r.date) },
            { key: "bookBalance", header: "Book", align: "right", render: (r) => <Money value={r.bookBalance} /> },
            { key: "statementBalance", header: "Statement", align: "right", render: (r) => <Money value={r.statementBalance} /> },
            { key: "difference", header: "Difference", align: "right", render: (r) => <Money value={r.difference} /> },
            { key: "note", header: "Note" },
          ]} />
        </Card>
      )}

      {modal === "edit" && <AccountForm account={account} onClose={close} onSaved={saved} />}
      {(modal === "deposit" || modal === "withdraw") && <FundsForm account={account} kind={modal} onClose={close} onSaved={saved} />}
      {modal === "transfer" && <TransferForm from={id} onClose={close} onSaved={saved} />}
      {modal === "reconcile" && <ReconcileForm account={account} onClose={close} onSaved={saved} />}
    </>
  );
};

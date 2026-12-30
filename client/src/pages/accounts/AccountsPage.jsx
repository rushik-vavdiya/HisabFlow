import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { ArrowLeftRight, Plus } from "lucide-react";

import { Button, Card, Money, PageHeader, Progress, StatCard } from "../../components/common/ui.jsx";
import { DataTable } from "../../components/tables/DataTable.jsx";
import { fetchAccounts } from "../../features/accounts/accountSlice.js";
import { useCan, useDataChanged } from "../../hooks/useApp.js";
import { label } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const AccountForm = dialog(() => import("../../components/forms/AccountForms.jsx"), "AccountForm");
const TransferForm = dialog(() => import("../../components/forms/AccountForms.jsx"), "TransferForm");

export const AccountsPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const can = useCan();
  const { items, totals } = useSelector((state) => state.accounts.list);
  const [modal, setModal] = useState(null);
  const reload = useCallback(() => dispatch(fetchAccounts()), [dispatch]);

  useEffect(() => { reload(); }, [reload]);
  useDataChanged(reload);

  const share = (a) => a.type === "credit_card"
    ? (a.outstanding / Math.max(1, a.card?.creditLimit || 0)) * 100
    : totals.liquid > 0 ? (a.balance / totals.liquid) * 100 : 0;

  return (
    <>
      <PageHeader title="Accounts" subtitle="Bank, cash, wallets and credit cards">
        {can("record") && <Button variant="secondary" icon={ArrowLeftRight} onClick={() => setModal("transfer")}>Transfer</Button>}
        {can("manage") && <Button icon={Plus} onClick={() => setModal("add")}>Add account</Button>}
      </PageHeader>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard title="Liquid balance" value={totals.liquid} />
        <StatCard title="Bank" value={totals.bank} />
        <StatCard title="Cash" value={totals.cash} />
        <StatCard title="Wallets" value={totals.wallet} />
        <StatCard title="Credit card debt" value={totals.creditCardDebt} tone="expense" />
      </div>
      <Card>
        <DataTable rows={items} empty="No accounts yet" onRowClick={(a) => navigate(`/accounts/${a.id}`)} columns={[
          { key: "name", header: "Account", render: (a) => (
            <div>
              <p className="font-medium text-stone-900">{a.name}</p>
              <p className="text-xs text-stone-500">{a.institution || "—"}{a.accountNumber && <span className="font-mono"> · {a.accountNumber.slice(-4)}</span>}</p>
            </div>
          ) },
          { key: "type", header: "Type", render: (a) => label(a.type) },
          { key: "share", header: "Share", render: (a) => (
            <div className="w-40">
              <Progress percent={share(a)} tone={a.type === "credit_card" ? "bg-amber-600" : "bg-brand-600"} className="h-1" />
              <p className="mt-1 text-[11px] text-stone-500">{Math.round(share(a))}% {a.type === "credit_card" ? "of limit" : "of cash"}</p>
            </div>
          ) },
          { key: "balance", header: "Balance", align: "right", render: (a) => a.type === "credit_card"
            ? <span><Money value={a.outstanding} tone="expense" className="font-medium" /><span className="ml-1 text-xs text-stone-500">owed</span></span>
            : <Money value={a.balance} className="font-medium" /> },
        ]} />
      </Card>
      {modal === "add" && <AccountForm onClose={() => setModal(null)} onSaved={reload} />}
      {modal === "transfer" && <TransferForm onClose={() => setModal(null)} onSaved={reload} />}
    </>
  );
};

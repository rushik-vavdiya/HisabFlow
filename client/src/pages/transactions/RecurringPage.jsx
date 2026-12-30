import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Play, Plus, Repeat } from "lucide-react";

import { Badge, Button, Card, Money, PageHeader, StatCard } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";
import { DataTable } from "../../components/tables/DataTable.jsx";
import { fetchRecurring, transactionApi } from "../../features/transactions/transactionSlice.js";
import { fetchLoans } from "../../features/loans/loanSlice.js";
import { runAction, useCan, useLookups, useDataChanged } from "../../hooks/useApp.js";
import { BILL_TYPES, PAYMENT_METHODS, RECURRENCE } from "../../utils/constants.js";
import { formatDate, label, todayInput, toRupees } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const FormModal = dialog(() => import("../../components/forms/FormFields.jsx"), "FormModal");

export const RecurringPage = () => {
  const dispatch = useDispatch();
  const can = useCan();
  const { accountOptions, liquidOptions, categoryNames, refreshAccounts } = useLookups();
  const rules = useSelector((state) => state.transactions.recurring);
  const loans = useSelector((state) => state.loans.list);
  const [creating, setCreating] = useState(false);
  const load = useCallback(() => dispatch(fetchRecurring()), [dispatch]);
  useDataChanged(load);

  useEffect(() => {
    dispatch(fetchRecurring());
    dispatch(fetchLoans({ status: "active" }));
  }, [dispatch]);

  const act = async (action, message) => { if (await runAction(action, message)) load(); };
  const [editing, setEditing] = useState(null);
  const monthly = (kind) => Math.round(rules.filter((r) => r.isActive && r.kind === kind).reduce((sum, r) => {
    const perMonth = { daily: 30, weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 }[r.frequency] ?? 30 / (r.customIntervalDays || 30);
    return sum + r.amount * perMonth;
  }, 0));

  return (
    <>
      <PageHeader title="Recurring" subtitle="Scheduled income, expenses, bills and EMI payments">
        {can("manage") && <>
          <Button variant="secondary" icon={Play} onClick={async () => {
            const result = await runAction(transactionApi.runRecurring);
            if (result) { load(); refreshAccounts(); runAction(async () => true, `${result.generated} item(s) processed`); }
          }}>Run due now</Button>
          <Button icon={Plus} onClick={() => setCreating(true)}>New recurring</Button>
        </>}
      </PageHeader>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard title="Active rules" raw value={rules.filter((r) => r.isActive).length} icon={Repeat} />
        <StatCard title="Monthly income" value={monthly("income")} tone="income" />
        <StatCard title="Monthly outflow" value={monthly("expense") + monthly("bill")} tone="expense" />
      </div>
      <Card>
        <DataTable rows={rules} empty="No recurring rules yet" columns={[
          { key: "name", header: "Name", render: (r) => <div><p className="font-medium">{r.name}</p>{r.lastError && <p className="text-xs text-red-600">{r.lastError}</p>}</div> },
          { key: "kind", header: "Kind", render: (r) => <Badge status={r.kind} /> },
          { key: "frequency", header: "Repeats", render: (r) => (r.frequency === "custom" ? `Every ${r.customIntervalDays} days` : label(r.frequency)) },
          { key: "target", header: "Linked to", render: (r) => r.loan?.name || r.account?.name || "—" },
          { key: "amount", header: "Amount", align: "right", render: (r) => (r.kind === "emi" ? "EMI due" : <Money value={r.amount} />) },
          { key: "next", header: "Next run", render: (r) => (r.isActive ? formatDate(r.nextRunDate) : <Badge status="cancelled">Paused</Badge>) },
          { key: "actions", header: "", align: "right", render: (r) => can("manage") && (
            <div className="flex justify-end gap-1">
              <Button size="sm" variant="ghost" onClick={() => setEditing(r)}>Edit</Button>
              <Button size="sm" variant="ghost" onClick={() => act(() => transactionApi.updateRecurring(r.id, { isActive: !r.isActive }), "Updated")}>{r.isActive ? "Pause" : "Resume"}</Button>
              <Button size="sm" variant="ghost" onClick={async () => (await confirmAction("Delete this rule?")) && act(() => transactionApi.deleteRecurring(r.id), "Deleted")}>Delete</Button>
            </div>
          ) },
        ]} />
      </Card>
      {editing && (
        <FormModal open title="Edit recurring rule" onClose={() => setEditing(null)} success="Rule updated"
          defaults={{ name: editing.name, amount: toRupees(editing.amount) }}
          fields={[{ name: "name", label: "Name" }, ...(editing.kind === "emi" ? [] : [{ name: "amount", label: "Amount (₹)", type: "money" }])]}
          onSubmit={async (body) => { await transactionApi.updateRecurring(editing.id, body); load(); }} />
      )}
      {creating && (
        <FormModal open wide title="New recurring rule" onClose={() => setCreating(false)} success="Recurring rule created"
          fields={[
            { name: "name", label: "Name" },
            { name: "kind", label: "Kind", type: "select", default: "expense", options: [
              { value: "income", label: "Income" }, { value: "expense", label: "Expense" }, { value: "bill", label: "Bill" }, { value: "emi", label: "Loan EMI auto-pay" }] },
            { name: "amount", label: "Amount (₹)", type: "money", hidden: (v) => v.kind === "emi" },
            { name: "category", label: "Category", hidden: (v) => v.kind === "emi", suggestions: (v) => categoryNames(v.kind === "income" ? "income" : "expense") },
            { name: "billType", label: "Bill type", type: "select", default: "custom", options: BILL_TYPES.filter((t) => t.value !== "credit_card"), hidden: (v) => v.kind !== "bill" },
            { name: "loan", label: "Loan", type: "select", options: loans.map((l) => ({ value: l.id, label: l.name })), hidden: (v) => v.kind !== "emi" },
            { name: "account", label: "Account", type: "select", options: (v) => (v.kind === "expense" ? accountOptions : liquidOptions), hidden: (v) => v.kind === "bill" },
            { name: "paymentMethod", label: "Payment method", type: "select", options: PAYMENT_METHODS, default: "bank_transfer", hidden: (v) => v.kind === "bill" },
            { name: "frequency", label: "Frequency", type: "select", options: RECURRENCE, default: "monthly" },
            { name: "customIntervalDays", label: "Every N days", type: "number", min: 1, max: 3650, default: 30, hidden: (v) => v.frequency !== "custom" },
            { name: "startDate", label: "Start date", type: "date", default: todayInput() },
            { name: "endDate", label: "End date", type: "date", required: false },
          ]}
          onSubmit={async (body) => { await transactionApi.createRecurring(body); load(); }} />
      )}
    </>
  );
};

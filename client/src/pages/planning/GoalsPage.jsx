import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Plus } from "lucide-react";

import { Badge, Button, Card, EmptyState, Money, PageHeader, Progress, StatCard, Tabs } from "../../components/common/ui.jsx";
import { Modal, confirmAction } from "../../components/common/Modal.jsx";
import { DataTable } from "../../components/tables/DataTable.jsx";
import { fetchGoals, goalApi } from "../../features/planning/planningSlice.js";
import { runAction, useCan, useDataChanged, useLookups } from "../../hooks/useApp.js";
import { GOAL_CATEGORIES } from "../../utils/constants.js";
import { formatDate, label, todayInput, toInputDate, toRupees } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const FormModal = dialog(() => import("../../components/forms/FormFields.jsx"), "FormModal");


export const GoalsPage = () => {
  const dispatch = useDispatch();
  const can = useCan();
  const { liquidOptions, refreshAccounts } = useLookups();
  const { items, totals } = useSelector((state) => state.planning.goals);
  const [tab, setTab] = useState("active");
  const [editing, setEditing] = useState(null);
  const [moving, setMoving] = useState(null);
  const [history, setHistory] = useState(null);
  const load = useCallback(() => dispatch(fetchGoals()), [dispatch]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);
  const act = async (action, message) => { if (await runAction(action, message)) load(); };
  const shown = items.filter((g) => g.status === tab);

  return (
    <>
      <PageHeader title="Savings goals" subtitle="Plan for what matters and track your progress">
        {can("manage") && <Button icon={Plus} onClick={() => setEditing({})}>New goal</Button>}
      </PageHeader>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total saved" value={totals.saved} tone="income" />
        <StatCard title="Total target" value={totals.target} />
        <StatCard title="Needed per month" value={totals.monthlyNeeded} tone="warn" />
        <StatCard title="Goals achieved" raw value={totals.achieved || 0} />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={["active", "achieved", "archived"].map((s) => ({ value: s, label: `${label(s)} (${items.filter((g) => g.status === s).length})` }))} />
      {shown.length === 0 ? <Card><EmptyState title={`No ${tab} goals`}>{tab === "active" && "Create a goal to start saving towards it."}</EmptyState></Card> : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((g) => (
            <Card key={g.id} className="flex flex-col">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-stone-900">{g.name}</p>
                  <p className="text-xs text-stone-500">{label(g.category)} · by {formatDate(g.targetDate)}</p>
                </div>
                {g.status === "active" ? <Badge status={g.onTrack ? "active" : "partial"}>{g.onTrack ? "On track" : "Behind"}</Badge> : <Badge status={g.status} />}
              </div>
              <div className="mt-5 flex items-end justify-between">
                <Money value={g.savedAmount} className="text-2xl font-semibold tracking-tight" />
                <span className="text-sm font-semibold text-brand-600">{g.progress}%</span>
              </div>
              <Progress percent={g.progress} tone={g.status === "achieved" ? "bg-emerald-500" : "bg-brand-600"} className="mt-2 h-1.5" />
              <div className="mt-3 flex-1 space-y-1 text-xs text-stone-500">
                <p>Target <Money value={g.targetAmount} />{g.account && ` · ${g.account.name}`}</p>
                {g.status === "active" && <p>Save <Money value={g.monthlyNeeded} className="font-semibold" /> / month · {g.daysLeft >= 0 ? `${g.daysLeft} days left` : "past deadline"}</p>}
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-stone-100 pt-4">
                {can("record") && g.status !== "archived" && <Button size="sm" onClick={() => setMoving({ goal: g, kind: "deposit" })}>Add money</Button>}
                {can("record") && g.status !== "archived" && g.savedAmount > 0 && <Button size="sm" variant="secondary" onClick={() => setMoving({ goal: g, kind: "withdrawal" })}>Withdraw</Button>}
                <Button size="sm" variant="ghost" onClick={() => setHistory(g)}>History</Button>
                {can("manage") && <>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(g)}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => act(() => goalApi.update(g.id, { status: g.status === "archived" ? "active" : "archived" }), "Goal updated")}>{g.status === "archived" ? "Restore" : "Archive"}</Button>
                  {!g.contributions.some((c) => c.transaction) && <Button size="sm" variant="ghost" onClick={async () => (await confirmAction(`Delete ${g.name}?`)) && act(() => goalApi.remove(g.id), "Goal deleted")}>Delete</Button>}
                </>}
              </div>
            </Card>
          ))}
        </div>
      )}

      {editing && (
        <FormModal open title={editing.id ? "Edit goal" : "New savings goal"} onClose={() => setEditing(null)} success="Goal saved"
          defaults={editing.id ? { ...editing, targetAmount: toRupees(editing.targetAmount), targetDate: toInputDate(editing.targetDate), account: editing.account?.id || "" } : {}}
          fields={[
            { name: "name", label: "Goal name", full: true },
            { name: "category", label: "Category", type: "select", options: GOAL_CATEGORIES, default: "emergency" },
            { name: "targetAmount", label: "Target amount (₹)", type: "money" },
            { name: "targetDate", label: "Target date", type: "date" },
            { name: "account", label: "Savings account", type: "select", options: liquidOptions, required: false, hint: "Optional account that holds this money" },
            { name: "notes", label: "Notes", type: "textarea", required: false, keepEmpty: true, full: true },
          ]}
          onSubmit={async (body) => { if (editing.id) await goalApi.update(editing.id, body); else await goalApi.create(body); load(); }} />
      )}

      {moving && (
        <FormModal open title={`${moving.kind === "deposit" ? "Add to" : "Withdraw from"} ${moving.goal.name}`} onClose={() => setMoving(null)} success="Goal updated"
          fields={[
            { name: "amount", label: "Amount (₹)", type: "money" },
            { name: "date", label: "Date", type: "date", default: todayInput() },
            ...(moving.goal.account ? [{
              name: "fromAccount", label: moving.kind === "deposit" ? "Transfer from" : "Transfer to", type: "select", required: false, full: true,
              placeholder: "Don't move money", options: liquidOptions.filter((o) => o.value !== moving.goal.account.id),
              hint: `Optionally move the money ${moving.kind === "deposit" ? "into" : "out of"} ${moving.goal.account.name}`,
            }] : []),
            { name: "note", label: "Note", required: false, full: true },
          ]}
          onSubmit={async (body) => { await goalApi.contribute(moving.goal.id, { ...body, kind: moving.kind }); load(); refreshAccounts(); }} />
      )}

      {history && (
        <Modal open wide title={`${history.name} history`} onClose={() => setHistory(null)}>
          <DataTable rows={[...history.contributions].reverse()} empty="No contributions yet" columns={[
            { key: "date", header: "Date", render: (c) => formatDate(c.date) },
            { key: "kind", header: "Type", render: (c) => <Badge status={c.kind === "deposit" ? "income" : "expense"}>{label(c.kind)}</Badge> },
            { key: "note", header: "Note", render: (c) => c.note || (c.transaction ? "Transfer" : "—") },
            { key: "amount", header: "Amount", align: "right", render: (c) => <Money value={c.amount} /> },
          ]} />
        </Modal>
      )}
    </>
  );
};

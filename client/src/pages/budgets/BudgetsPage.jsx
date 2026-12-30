import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Copy, Plus } from "lucide-react";

import toast from "react-hot-toast";
import { Badge, Button, Card, EmptyState, Money, PageHeader, Progress, StatCard, Trend } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";
import { inputClass } from "../../components/forms/Field.jsx";
import { BarSeries, COLORS } from "../../components/charts/Charts.jsx";
import { budgetApi, fetchBudgetHistory, fetchBudgets } from "../../features/budgets/budgetSlice.js";
import { runAction, useCan, useDataChanged, useLookups } from "../../hooks/useApp.js";
import { currentMonth, formatMoney, formatMonth, toRupees } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const FormModal = dialog(() => import("../../components/forms/FormFields.jsx"), "FormModal");

export const BudgetsPage = () => {
  const dispatch = useDispatch();
  const can = useCan();
  const { categoryNames } = useLookups();
  const { current, history } = useSelector((state) => state.budgets);
  const [month, setMonth] = useState(currentMonth());
  const [editing, setEditing] = useState(null);

  const load = useCallback(() => { dispatch(fetchBudgets(month)); dispatch(fetchBudgetHistory()); }, [dispatch, month]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);
  const overall = current.items.find((b) => b.category === "All");
  const budgeted = overall ? overall.limit : current.items.reduce((sum, b) => sum + b.limit, 0);
  const copy = async () => {
    const result = await runAction(() => budgetApi.copy(month));
    if (result) { toast.success(result.copied ? `${result.copied} budget(s) copied` : "All budgets already exist"); load(); }
  };

  return (
    <>
      <PageHeader title="Budgets" subtitle="Monthly spending limits">
        <input type="month" aria-label="Month" className={`${inputClass} w-auto!`} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        {can("manage") && <Button variant="secondary" icon={Copy} onClick={copy}>Copy last month</Button>}
        {can("manage") && <Button icon={Plus} onClick={() => setEditing({})}>Set budget</Button>}
      </PageHeader>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard title="Spent this month" value={current.totalSpent} tone="expense" trend={<Trend current={current.totalSpent} previous={current.previousTotalSpent} invert />} />
        <StatCard title="Spent previous month" value={current.previousTotalSpent} />
        <StatCard title="Budgeted" value={budgeted} hint={`${current.items.filter((b) => b.exceeded).length} over limit`} />
      </div>
      {current.items.length === 0 ? <Card><EmptyState title="No budgets for this month">Set a spending limit or copy last month's budgets.</EmptyState></Card> : (
        <div className="grid gap-4 md:grid-cols-2">
          {current.items.map((b) => (
            <Card key={b.id} title={b.category === "All" ? "Overall monthly budget" : b.category} action={b.exceeded && <Badge status="overdue">Exceeded</Badge>}>
              <div className="mb-2 flex justify-between text-sm"><span><Money value={b.spent} /> of {formatMoney(b.limit)}</span><span>{b.percentUsed}%</span></div>
              <Progress percent={b.percentUsed} tone={b.exceeded ? "bg-red-500" : b.percentUsed >= b.alertPercent ? "bg-amber-500" : "bg-emerald-500"} className="h-1.5" />
              <div className="mt-3 flex items-center justify-between text-xs text-stone-500">
                <span>Remaining <Money value={b.remaining} tone={b.remaining < 0 ? "expense" : "income"} /> · Last month {formatMoney(b.previousSpent)}</span>
                {can("manage") && (
                  <span className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(b)}>Edit</Button>
                    <Button size="sm" variant="ghost" onClick={async () => (await confirmAction("Delete this budget?")) && (await runAction(() => budgetApi.remove(b.id), "Budget deleted")) && load()}>Delete</Button>
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      <Card title="Budget history" className="mt-6">
        <BarSeries data={[...history].reverse()} xKey="month" formatX={formatMonth}
          series={[{ key: "limit", name: "Budget", color: COLORS.neutral }, { key: "spent", name: "Spent", color: COLORS.expense }]} />
      </Card>
      {editing && (
        <FormModal open title="Set budget" onClose={() => setEditing(null)} success="Budget saved"
          defaults={{ category: editing.category || "All", limit: toRupees(editing.limit), alertPercent: editing.alertPercent || 80 }}
          fields={[
            { name: "category", label: "Category", type: "select", options: [{ value: "All", label: "All expenses" }, ...categoryNames("expense").map((c) => ({ value: c, label: c }))] },
            { name: "limit", label: "Limit (₹)", type: "money" },
            { name: "alertPercent", label: "Alert at %", type: "number", min: 1, max: 100 },
          ]}
          onSubmit={async (body) => { await budgetApi.save({ ...body, month }); load(); }} />
      )}
    </>
  );
};

import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { Badge, Button, Card, Money, PageHeader, PageSkeleton, Progress } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";
import { DataTable } from "../../components/tables/DataTable.jsx";
import { CycleToggle, LIMIT_LABELS, PlanCards, PlanComparison, formatPrice, priceFor } from "../../components/plans/Pricing.jsx";
import { fetchSubscription, subscriptionApi } from "../../features/subscriptions/subscriptionSlice.js";
import { runAction } from "../../hooks/useApp.js";
import { formatDate, label } from "../../utils/format.js";

export const SubscriptionPage = () => {
  const dispatch = useDispatch();
  const [params] = useSearchParams();
  const overview = useSelector((state) => state.subscriptions.overview);
  const [cycle, setCycle] = useState(params.get("cycle") === "yearly" ? "yearly" : null);
  useEffect(() => { dispatch(fetchSubscription()); }, [dispatch]);
  if (!overview) return <PageSkeleton />;
  const { subscription, usage, payments, plans, features, gateway } = overview;
  const plan = subscription.plan;
  const currentCycle = subscription.billingCycle || "monthly";
  const shownCycle = cycle || currentCycle;
  const act = async (action, message) => { if (await runAction(action, message)) dispatch(fetchSubscription()); };

  const choose = async (p) => {
    const target = p.price === 0 ? "monthly" : shownCycle;
    const lost = (plan.access || []).filter((key) => !p.access.includes(key)).map((key) => features[key]);
    const message = `Switch to ${p.name}${p.price > 0 ? ` (${target})` : ""}?${lost.length ? ` You will lose access to: ${lost.join(", ")}.` : ""}`;
    if (await confirmAction(message, { variant: "primary", confirmLabel: "Switch plan" })) act(() => subscriptionApi.change(p.code, target), `Switched to ${p.name}`);
  };

  return (
    <>
      <PageHeader title="Subscription" subtitle={gateway === "sandbox" ? "Payments are not live yet. Plan changes are applied in test mode." : "Your plan and usage"} />
      <Card title={`Current plan: ${plan.name}`} subtitle={plan.price > 0 ? `${formatPrice(priceFor(plan, currentCycle))} · ${label(currentCycle)}` : "Free"} className="mb-8" action={<Badge status={subscription.status} />}>
        {subscription.currentPeriodEnd && (
          <div className="mb-5 flex flex-wrap items-center gap-3 text-[13px] text-stone-600">
            <span>{subscription.autoRenew ? "Renews" : "Ends"} on {formatDate(subscription.currentPeriodEnd)}</span>
            <Button size="sm" variant="secondary" onClick={() => act(subscriptionApi.renew, "Subscription renewed")}>Renew now</Button>
            {subscription.status === "active" && <Button size="sm" variant="ghost" onClick={async () => (await confirmAction("Cancel renewal?")) && act(subscriptionApi.cancel, "Subscription cancelled")}>Cancel</Button>}
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(LIMIT_LABELS).map(([key, text]) => {
            const percent = plan.limits[key] ? (usage[key] / plan.limits[key]) * 100 : 100;
            return (
              <div key={key}>
                <div className="mb-1.5 flex justify-between text-xs text-stone-600"><span>{text}</span><span className="font-mono">{usage[key]} / {plan.limits[key]}</span></div>
                <Progress percent={percent} tone={percent >= 90 ? "bg-red-500" : "bg-brand-500"} />
              </div>
            );
          })}
        </div>
      </Card>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-xl font-semibold text-stone-900">Plans</h2>
        <CycleToggle value={shownCycle} onChange={setCycle} plans={plans} />
      </div>
      <div className="mb-8">
        <PlanCards plans={plans} cycle={shownCycle} features={features} highlight={params.get("plan") || "pro"} action={(p) => {
          const current = p.code === plan.code && (p.price === 0 || shownCycle === currentCycle) && subscription.status === "active";
          return (
            <Button className="w-full" variant={current ? "secondary" : "primary"} disabled={current} onClick={() => choose(p)}>
              {current ? "Current plan" : p.code === plan.code ? `Switch to ${shownCycle}` : `Choose ${p.name}`}
            </Button>
          );
        }} />
      </div>

      <h2 className="mb-4 font-serif text-xl font-semibold text-stone-900">Compare features</h2>
      <div className="mb-8"><PlanComparison plans={plans} features={features} /></div>

      {payments.length > 0 && (
        <Card title="Plan history">
          <DataTable rows={payments} columns={[
            { key: "createdAt", header: "Date", render: (p) => formatDate(p.createdAt) },
            { key: "plan", header: "Plan", render: (p) => p.plan?.name },
            { key: "cycle", header: "Cycle", render: (p) => label(p.billingCycle || "monthly") },
            { key: "kind", header: "Type", render: (p) => label(p.kind) },
            { key: "amount", header: "Amount", align: "right", render: (p) => <Money value={p.amount} /> },
          ]} />
        </Card>
      )}
    </>
  );
};

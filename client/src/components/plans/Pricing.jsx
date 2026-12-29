import { Check } from "lucide-react";
import { formatMoney } from "../../utils/format.js";

export const PLAN_FEATURES = {
  insights: "Insights and cash-flow forecast",
  goals: "Savings goals",
  recurring: "Recurring transactions",
  import_export: "CSV import and export",
  automation: "Automation rules",
  report_export: "PDF and Excel reports",
  invoicing: "Invoices and contacts",
  audit_log: "Audit log",
};

export const LIMIT_LABELS = { accounts: "Accounts", loans: "Active loans", members: "Team members", transactionsPerMonth: "Transactions per month", bills: "Open bills" };

export const yearlyPrice = (plan) => plan.yearlyPrice || plan.price * 12;
export const priceFor = (plan, cycle) => (cycle === "yearly" ? yearlyPrice(plan) : plan.price);
export const saving = (plan) => (plan.price > 0 ? Math.round((1 - yearlyPrice(plan) / (plan.price * 12)) * 100) : 0);
export const formatPrice = (value) => formatMoney(value).replace(/\.00$/, "");

export const CycleToggle = ({ value, onChange, plans }) => {
  const best = Math.max(0, ...plans.map(saving));
  return (
    <div role="group" aria-label="Billing cycle" className="inline-flex gap-1 rounded-lg border border-stone-200 bg-stone-100 p-1">
      {["monthly", "yearly"].map((cycle) => (
        <button key={cycle} type="button" aria-pressed={value === cycle} onClick={() => onChange(cycle)}
          className={`h-8 rounded-md px-4 text-[13px] font-medium transition-colors ${value === cycle ? "bg-surface text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"}`}>
          {cycle === "monthly" ? "Monthly" : `Yearly${best > 0 ? ` · save ${best}%` : ""}`}
        </button>
      ))}
    </div>
  );
};

export const PlanCards = ({ plans, cycle, features = PLAN_FEATURES, action, highlight }) => (
  <div className={`ledger-strip ${plans.length >= 3 ? "lg:grid-cols-3" : plans.length === 2 ? "md:grid-cols-2" : ""}`}>
    {plans.map((plan, index) => {
      const price = priceFor(plan, cycle);
      const previous = plans[index - 1];
      const inherits = previous && plan.features.includes(`Everything in ${previous.name}`) && (previous.access || []).every((key) => plan.access?.includes(key));
      const included = Object.keys(features).filter((key) => plan.access?.includes(key) && !(inherits && previous.access?.includes(key)));
      return (
        <section key={plan.id} className={`flex flex-col p-6 ${highlight === plan.code ? "shadow-[inset_0_3px_0_var(--color-brand-600)]" : ""}`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-stone-900">{plan.name}</h3>
            {highlight === plan.code && <span className="text-xs font-medium text-link">Recommended</span>}
          </div>
          <p className="mt-1 min-h-10 text-[13px] text-stone-500">{plan.description}</p>
          <p className="mt-4 text-4xl font-semibold tracking-tight text-stone-900">
            {formatPrice(price)}
            <span className="font-sans text-xs font-normal tracking-normal text-stone-500"> / {cycle === "yearly" && price > 0 ? "year" : "month"}</span>
          </p>
          <p className="mt-1 h-4 text-xs text-stone-500">
            {price === 0 ? "Free for as long as you like" : cycle === "yearly" ? `${formatPrice(Math.round(price / 1200) * 100)} a month, billed yearly` : "Billed monthly"}
          </p>
          <div className="mt-5">{action(plan)}</div>
          <dl className="mt-6 space-y-1.5 border-t border-stone-200 pt-4 text-[13px]">
            {Object.entries(LIMIT_LABELS).map(([key, name]) => (
              <div key={key} className="flex justify-between gap-3"><dt className="text-stone-500">{name}</dt><dd className="font-mono text-xs text-stone-800">{plan.limits[key].toLocaleString("en-IN")}</dd></div>
            ))}
          </dl>
          <ul className="mt-4 space-y-2 border-t border-stone-200 pt-4 text-[13px] text-stone-700">
            {[...plan.features, ...included.map((key) => features[key])].map((item) => (
              <li key={item} className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />{item}</li>
            ))}
          </ul>
        </section>
      );
    })}
  </div>
);

export const PlanComparison = ({ plans, features = PLAN_FEATURES }) => (
  <div className="surface overflow-x-auto">
    <table className="w-full min-w-[560px] text-[13px]">
      <thead>
        <tr className="border-b border-stone-200 bg-stone-50 text-left">
          <th className="eyebrow px-5 py-3">Feature</th>
          {plans.map((p) => <th key={p.id} className="px-5 py-3 text-center font-semibold text-stone-900">{p.name}</th>)}
        </tr>
      </thead>
      <tbody className="divide-y divide-stone-100">
        {[["Core bookkeeping", () => true], ["Bills, loans and EMI", () => true], ["Budgets, calendar and reports", () => true], ...Object.entries(features).map(([key, name]) => [name, (p) => p.access?.includes(key)])].map(([name, has]) => (
          <tr key={name} className="transition-colors hover:bg-stone-50">
            <td className="px-5 py-2.5 text-stone-700">{name}</td>
            {plans.map((p) => (
              <td key={p.id} className="px-5 py-2.5 text-center">
                {has(p) ? <Check className="mx-auto size-4 text-brand-600" aria-label="Included" /> : <span className="text-stone-400" aria-label="Not included">—</span>}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

import { useEffect, useState } from "react";
import { Card, EmptyState, Money, PageHeader, StatCard, Tabs } from "../../components/common/ui.jsx";
import { AreaSeries, COLORS, DonutChart } from "../../components/charts/Charts.jsx";
import { Field, Select, inputClass } from "../../components/forms/Field.jsx";
import { loanApi } from "../../features/loans/loanSlice.js";
import { useDebounced } from "../../hooks/useApp.js";
import { INTEREST_METHODS } from "../../utils/constants.js";
import { formatShortDate, todayInput, toInputDate, toPaise } from "../../utils/format.js";

const NumberField = ({ label, value, onChange }) => (
  <Field label={label}><input className={inputClass} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} /></Field>
);

const useFields = (initial) => {
  const [values, setValues] = useState(initial);
  const field = (key, label) => <NumberField label={label} value={values[key]} onChange={(v) => setValues((s) => ({ ...s, [key]: v }))} />;
  return [values, setValues, field];
};

const EmiCalculator = () => {
  const [values, setValues, field] = useFields({ principal: "500000", rate: "10.5", months: "60", method: "reducing" });
  const input = useDebounced(values);
  const [result, setResult] = useState(null);
  useEffect(() => {
    const principal = toPaise(input.principal);
    const interestRate = Number(input.rate);
    const installments = Number(input.months);
    if (!(principal > 0) || !(interestRate >= 0 && interestRate <= 100) || !(Number.isInteger(installments) && installments >= 1 && installments <= 600)) { setResult(null); return undefined; }
    let cancelled = false;
    loanApi.preview({ principal, interestRate, interestMethod: input.method, installments, frequency: "monthly", startDate: todayInput() })
      .then((data) => !cancelled && setResult({ ...data, principal }))
      .catch(() => !cancelled && setResult(null));
    return () => { cancelled = true; };
  }, [input]);

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <Card title="Loan details">
        <div className="space-y-4">
          {field("principal", "Loan amount (₹)")}
          {field("rate", "Annual interest (%)")}
          {field("months", "Tenure (months)")}
          <Field label="Interest method"><Select options={INTEREST_METHODS} value={values.method} onChange={(e) => setValues({ ...values, method: e.target.value })} /></Field>
        </div>
      </Card>
      {!result ? <Card><EmptyState title="Enter valid loan details" /></Card> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard title="Monthly EMI" value={result.emiAmount} />
            <StatCard title="Total interest" value={result.totalInterest} tone="expense" />
            <StatCard title="Total payable" value={result.totalPayable} />
          </div>
          <Card title="Breakdown"><DonutChart data={[{ name: "Principal", value: result.principal }, { name: "Interest", value: result.totalInterest }]} nameKey="name" valueKey="value" /></Card>
          <Card title="Outstanding balance">
            <AreaSeries height={220} data={result.installments.map((i) => ({ date: toInputDate(i.dueDate), balance: i.closingPrincipal }))} xKey="date" formatX={formatShortDate} series={[{ key: "balance", name: "Balance", color: COLORS.accent }]} />
          </Card>
        </div>
      )}
    </div>
  );
};

const GrowthCalculator = ({ sip }) => {
  const [values, , field] = useFields({ amount: sip ? "10000" : "100000", rate: "12", years: "10" });
  const amount = toPaise(values.amount);
  const rate = Number(values.rate);
  const years = Number(values.years);
  const valid = amount > 0 && rate >= 0 && rate <= 100 && Number.isInteger(years) && years >= 1 && years <= 50;
  const series = [];
  if (valid) {
    const monthly = rate / 1200;
    let value = sip ? 0 : amount;
    let invested = sip ? 0 : amount;
    for (let m = 1; m <= years * 12; m += 1) {
      if (sip) { value += amount; invested += amount; }
      value *= 1 + monthly;
      if (m % 12 === 0) series.push({ year: `Y${m / 12}`, value: Math.round(value), invested });
    }
  }
  const last = series[series.length - 1];
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <Card title="Investment">
        <div className="space-y-4">
          {field("amount", sip ? "Monthly investment (₹)" : "Lump sum (₹)")}
          {field("rate", "Expected annual return (%)")}
          {field("years", "Years")}
        </div>
      </Card>
      {!last ? <Card><EmptyState title="Enter valid investment details" /></Card> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard title="Invested" value={last.invested} />
            <StatCard title="Estimated returns" value={last.value - last.invested} tone="income" />
            <StatCard title="Future value" value={last.value} />
          </div>
          <Card title="Growth over time" subtitle={<>Returns are estimates. Final value <Money value={last.value} /></>}>
            <AreaSeries data={series} xKey="year" series={[{ key: "value", name: "Value", color: COLORS.accent }, { key: "invested", name: "Invested", color: COLORS.neutral }]} />
          </Card>
        </div>
      )}
    </div>
  );
};

export const CalculatorsPage = () => {
  const [tab, setTab] = useState("emi");
  return (
    <>
      <PageHeader title="Calculators" subtitle="Plan loans and investments before you commit" />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "emi", label: "Loan EMI" }, { value: "sip", label: "SIP" }, { value: "lump", label: "Lump sum" }]} />
      {tab === "emi" ? <EmiCalculator /> : <GrowthCalculator key={tab} sip={tab === "sip"} />}
    </>
  );
};

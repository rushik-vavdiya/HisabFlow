import { Button } from "../../components/common/ui.jsx";
import { inputClass } from "../../components/forms/Field.jsx";
import { toPaise } from "../../utils/format.js";

// Lets the user enter their own installment dates and amounts
export const CustomScheduleEditor = ({ rows, onChange }) => {
  const update = (index, patch) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  return (
    <div className="space-y-2 rounded-lg border border-stone-200 p-3">
      <p className="text-xs text-stone-500">Optional custom schedule. The last installment settles whatever principal remains.</p>
      {rows.map((row, i) => (
        <div key={i} className="flex gap-2">
          <input type="date" aria-label={`Installment ${i + 1} date`} className={inputClass} value={row.dueDate} onChange={(e) => update(i, { dueDate: e.target.value })} />
          <input inputMode="decimal" placeholder="Amount ₹" aria-label={`Installment ${i + 1} amount`} className={inputClass} value={row.amount} onChange={(e) => update(i, { amount: e.target.value })} />
          <Button variant="ghost" size="sm" onClick={() => onChange(rows.filter((_, j) => j !== i))}>Remove</Button>
        </div>
      ))}
      <Button variant="secondary" size="sm" onClick={() => onChange([...rows, { dueDate: "", amount: "" }])}>Add installment</Button>
    </div>
  );
};

export const customSchedulePayload = (rows) => {
  if (!rows.length) return undefined;
  return rows.map((row, i) => {
    const amount = toPaise(row.amount);
    if (!row.dueDate || !(amount > 0)) throw new Error(`Complete custom installment ${i + 1}`);
    return { dueDate: row.dueDate, amount };
  });
};

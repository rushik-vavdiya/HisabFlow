import { DATE_RANGES } from "../../utils/constants.js";
import { todayInput } from "../../utils/format.js";
import { inputClass } from "../forms/Field.jsx";

export const DateRangeFilter = ({ value, onChange }) => (
  <div className="flex flex-wrap items-center gap-2">
    <select aria-label="Date range" className={`${inputClass} w-auto!`} value={value.range}
      onChange={(e) => onChange(e.target.value === "custom" ? { range: "custom", from: value.from || todayInput(), to: value.to || todayInput() } : { range: e.target.value })}>
      {DATE_RANGES.map((range) => <option key={range.value} value={range.value}>{range.label}</option>)}
    </select>
    {value.range === "custom" && (
      <>
        <input type="date" aria-label="From" className={`${inputClass} w-auto!`} value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })} />
        <input type="date" aria-label="To" className={`${inputClass} w-auto!`} value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })} />
      </>
    )}
  </div>
);

export const isValidRange = (value) => value.range !== "custom" || (value.from && value.to && value.from <= value.to);

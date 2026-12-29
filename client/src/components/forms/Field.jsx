import { Search } from "lucide-react";


export const inputClass = "min-h-10 w-full rounded-lg border border-stone-200 bg-surface px-3.5 py-2 text-[13px] text-stone-900 shadow-xs outline-none transition-all duration-300 placeholder:text-stone-400 hover:border-stone-300 focus:border-stone-900 focus:shadow-[0_0_0_4px_var(--color-stone-100)] disabled:bg-stone-100";

export const Field = ({ label, error, hint, children, className = "" }) => (
  <label className={`group block ${className}`}>
    {label && <span className="mb-1.5 block text-[12px] font-medium text-stone-600 transition-colors group-focus-within:text-stone-900">{label}</span>}
    {children}
    {hint && !error && <span className="mt-1 block text-xs text-stone-400">{hint}</span>}
    {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
  </label>
);

export const Select = ({ options, placeholder, className = "", ...props }) => (
  <select className={`${inputClass} ${className}`} {...props}>
    {placeholder !== undefined && <option value="">{placeholder}</option>}
    {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
  </select>
);

export const SearchInput = ({ className = "", ...props }) => (
  <div className={`relative ${className}`}>
    <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
    <input type="search" className={`${inputClass} pl-10`} {...props} />
  </div>
);

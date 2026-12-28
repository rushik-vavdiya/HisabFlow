import Decimal from "decimal.js";

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export { Decimal };

// Rounds a decimal paise value to whole paise (half up)
export const roundPaise = (value) => new Decimal(value).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();

// Sums a list of paise amounts
export const sumPaise = (items, pick = (item) => item) => items.reduce((total, item) => total + (pick(item) || 0), 0);

// Formats paise for emails and exports
export const formatMoney = (paise) =>
  `INR ${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

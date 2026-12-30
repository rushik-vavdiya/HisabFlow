const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

// Formats integer paise as rupees
export const formatMoney = (paise = 0) => currency.format(paise / 100);

export const formatCompact = (paise = 0) => `₹${compact.format(paise / 100)}`;

// Converts a rupee input string into integer paise without float errors
export const toPaise = (value) => {
  const text = String(value ?? "").trim();
  if (!/^\d+(\.\d{0,2})?$/.test(text)) return NaN;
  const [whole, fraction = ""] = text.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
};

export const toRupees = (paise) => (paise === undefined || paise === null ? "" : (paise / 100).toFixed(2));

export const label = (value = "") => String(value).replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

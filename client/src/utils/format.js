import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";

dayjs.extend(utc);

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

// Formats integer paise as rupees
export const formatMoney = (paise = 0) => currency.format(paise / 100);

export const formatCompact = (paise = 0) =>
  `₹${new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(paise / 100)}`;

// Converts a rupee input string into integer paise without float errors
export const toPaise = (value) => {
  const text = String(value ?? "").trim();
  if (!/^\d+(\.\d{0,2})?$/.test(text)) return NaN;
  const [whole, fraction = ""] = text.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
};

export const toRupees = (paise) => (paise === undefined || paise === null ? "" : (paise / 100).toFixed(2));

export const formatDate = (value) => (value ? dayjs.utc(value).format("DD MMM YYYY") : "—");
export const toInputDate = (value) => (value ? dayjs.utc(value).format("YYYY-MM-DD") : "");
export const todayInput = () => dayjs().format("YYYY-MM-DD");
export const currentMonth = () => dayjs().format("YYYY-MM");
export const formatMonth = (key) => dayjs(`${key}-01`).format("MMM YYYY");

export const formatShortDate = (value) => (value ? dayjs.utc(value).format("DD MMM") : "—");
export const formatPeriod = (key = "") => (key.length === 7 ? formatMonth(key) : key.length === 10 ? formatShortDate(key) : key);
export const shiftMonth = (key, by) => dayjs(`${key}-01`).add(by, "month").format("YYYY-MM");
export const daysFromNow = (value) => dayjs.utc(value).startOf("day").diff(dayjs.utc(todayInput()), "day");
export const relativeDay = (value) => {
  const days = daysFromNow(value);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
};
export const parseTags = (value = "") => [...new Set(String(value).split(",").map((t) => t.trim().replace(/^#/, "").toLowerCase()).filter(Boolean))].slice(0, 10);

export const label = (value = "") => String(value).replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

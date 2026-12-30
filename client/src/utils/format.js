import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";

dayjs.extend(utc);

import { label } from "./money.js";

export { formatCompact, formatMoney, label, toPaise, toRupees } from "./money.js";

// Entries made in Lend & borrow are named for what happened, not for how the ledger files them
export const typeLabel = (t) => (t.party ? (t.direction === "out" ? "Money given" : "Money received") : label(t.type));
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

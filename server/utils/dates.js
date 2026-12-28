import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import isoWeek from "dayjs/plugin/isoWeek.js";
import { env } from "../config/env.js";

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(isoWeek);

// Calendar dates are stored as UTC midnight so they never shift between timezones
export const toDay = (value) => dayjs.utc(typeof value === "string" ? value.slice(0, 10) : value).startOf("day").toDate();

export const dayKey = (value) => dayjs.utc(value).format("YYYY-MM-DD");

export const monthKey = (value) => dayjs.utc(value).format("YYYY-MM");

// Today's calendar date in the app timezone
export const today = () => toDay(dayjs().tz(env.APP_TIMEZONE).format("YYYY-MM-DD"));

export const addDays = (value, days) => dayjs.utc(value).add(days, "day").toDate();

// Adds months while keeping the original day of month where possible
export const addMonths = (value, months) => dayjs.utc(value).add(months, "month").toDate();

export const diffDays = (later, earlier) => dayjs.utc(later).diff(dayjs.utc(earlier), "day");

// Date of the nth occurrence from an anchor date
export const occurrenceDate = (anchor, frequency, index, customDays = 30) => {
  const start = dayjs.utc(anchor);
  switch (frequency) {
    case "daily": return start.add(index, "day").toDate();
    case "weekly": return start.add(index, "week").toDate();
    case "monthly": return start.add(index, "month").toDate();
    case "quarterly": return start.add(index * 3, "month").toDate();
    case "yearly": return start.add(index, "year").toDate();
    default: return start.add(index * customDays, "day").toDate();
  }
};

// Resolves a dashboard/report date preset into an inclusive range
export const resolveRange = ({ range = "this_month", from, to } = {}) => {
  const now = dayjs.utc(today());
  const span = (start, end) => ({ from: start.startOf("day").toDate(), to: end.startOf("day").toDate() });
  switch (range) {
    case "today": return span(now, now);
    case "this_week": return span(now.startOf("isoWeek"), now.endOf("isoWeek"));
    case "last_month": {
      const last = now.subtract(1, "month");
      return span(last.startOf("month"), last.endOf("month"));
    }
    case "this_year": return span(now.startOf("year"), now.endOf("year"));
    case "custom": return { from: toDay(from), to: toDay(to) };
    default: return span(now.startOf("month"), now.endOf("month"));
  }
};

export const monthBounds = (key) => {
  const start = dayjs.utc(`${key}-01`);
  return { from: start.toDate(), to: start.endOf("month").startOf("day").toDate() };
};

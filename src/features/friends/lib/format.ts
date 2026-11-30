import type { FriendPerson } from "../model/types";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function formatAgo(
  iso: string,
  locale: string,
  justNow: string,
  now = Date.now(),
): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const diff = Math.max(0, now - then);
  const format = new Intl.RelativeTimeFormat(locale, {
    numeric: "auto",
    style: "short",
  });
  if (diff < MINUTE) return justNow;
  if (diff < HOUR) return format.format(-Math.floor(diff / MINUTE), "minute");
  if (diff < DAY) return format.format(-Math.floor(diff / HOUR), "hour");
  if (diff < 7 * DAY) return format.format(-Math.floor(diff / DAY), "day");
  if (diff < 30 * DAY) {
    return format.format(-Math.floor(diff / (7 * DAY)), "week");
  }
  if (diff < 365 * DAY) {
    return format.format(-Math.floor(diff / (30 * DAY)), "month");
  }
  return format.format(-Math.floor(diff / (365 * DAY)), "year");
}

export function formatSinceMonth(
  iso: string,
  locale: string,
  now = new Date(),
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(date);
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  return date.getFullYear() === now.getFullYear() ? month : `${month} ${year}`;
}

export function matchesQuery(person: FriendPerson, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return true;
  return [person.displayName, person.username].some((value) =>
    value?.toLocaleLowerCase().includes(needle),
  );
}

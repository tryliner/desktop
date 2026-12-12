import type { AccountSession } from "@/shared/api";

const OS_NAMES: Record<NonNullable<AccountSession["device"]["os"]>, string> = {
  windows: "Windows",
  macos: "macOS",
  linux: "Linux",
  ios: "iOS",
  android: "Android",
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function deviceTitle(
  device: AccountSession["device"],
  unknown: string,
): string {
  const os = device.os ? OS_NAMES[device.os] : null;
  const client =
    device.client === "desktop"
      ? ["Liner", device.appVersion].filter(Boolean).join(" ")
      : device.browser;
  const parts = [os, client].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : unknown;
}

const SHORT_OS_NAMES: Record<
  NonNullable<AccountSession["device"]["os"]>,
  string
> = {
  windows: "Windows",
  macos: "Mac",
  linux: "Linux",
  ios: "iPhone",
  android: "Android",
};

export function deviceShortName(
  device: AccountSession["device"],
  unknown: string,
): string {
  if (device.client === "browser" && device.browser) return device.browser;
  return device.os ? SHORT_OS_NAMES[device.os] : unknown;
}

export function formatMonth(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
  });
}

export function formatDay(
  iso: string,
  locale: string,
  now = new Date(),
): string {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export function formatAgo(
  iso: string,
  locale: string,
  now = Date.now(),
): string {
  const elapsed = Math.max(0, now - Date.parse(iso));
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (elapsed < HOUR) {
    return format.format(-Math.max(1, Math.round(elapsed / MINUTE)), "minute");
  }
  if (elapsed < DAY) return format.format(-Math.round(elapsed / HOUR), "hour");
  if (elapsed < 30 * DAY) {
    return format.format(-Math.round(elapsed / DAY), "day");
  }
  return formatDay(iso, locale, new Date(now));
}

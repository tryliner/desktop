import type { Track } from "@/shared/types";

export interface ListeningHistoryEntry {
  id: string;
  track: Track;
  listenedAt: string;
  albumId?: string;
  albumTitle?: string;
}

export type HistoryDateGroupKind = "today" | "yesterday" | "date";

export interface HistoryDateGroup {
  key: string;
  kind: HistoryDateGroupKind;
  date: Date;
  entries: ListeningHistoryEntry[];
}

export interface HistoryDateLabels {
  today: string;
  yesterday: string;
}

function localDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function groupHistoryByDate(
  entries: readonly ListeningHistoryEntry[],
  now: Date = new Date(),
): HistoryDateGroup[] {
  const todayStart = startOfLocalDay(now);
  const yesterdayStart = new Date(
    todayStart.getFullYear(),
    todayStart.getMonth(),
    todayStart.getDate() - 1,
  );
  const todayKey = localDayKey(todayStart);
  const yesterdayKey = localDayKey(yesterdayStart);

  const groupsByKey = new Map<string, HistoryDateGroup>();

  for (const entry of entries) {
    const parsed = new Date(entry.listenedAt);
    if (Number.isNaN(parsed.getTime())) continue;

    const dayStart = startOfLocalDay(parsed);
    const key = localDayKey(dayStart);
    const existing = groupsByKey.get(key);
    if (existing) {
      existing.entries.push(entry);
      continue;
    }

    const kind: HistoryDateGroupKind =
      key === todayKey ? "today" : key === yesterdayKey ? "yesterday" : "date";

    groupsByKey.set(key, {
      key,
      kind,
      date: dayStart,
      entries: [entry],
    });
  }

  return Array.from(groupsByKey.values());
}

export function formatHistoryGroupLabel(
  group: HistoryDateGroup,
  labels: HistoryDateLabels,
  locale?: string,
  now: Date = new Date(),
): string {
  if (group.kind === "today") return labels.today;
  if (group.kind === "yesterday") return labels.yesterday;

  const sameYear = group.date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(group.date);
}

export function formatListenedTime(
  listenedAt: string,
  locale?: string,
): string | undefined {
  const parsed = new Date(listenedAt);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

export function formatHistoryDuration(
  durationMs: number | undefined,
): string | undefined {
  if (!durationMs || durationMs <= 0) return undefined;
  const totalSeconds = Math.floor(durationMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

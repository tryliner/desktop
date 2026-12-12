type Translate = (
  key: string,
  vars?: Record<string, string | number>,
) => string;

export function formatListenedTime(ms: number, t: Translate): string {
  const minutes = Math.floor(ms / 60000);
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return t("profile.listened_minutes", { minutes });
  return t("profile.listened_time", { hours, minutes: minutes % 60 });
}

export function formatPlaylistMeta(
  trackCount: number,
  durationMs: number,
  t: Translate,
): string {
  const minutes = Math.floor(durationMs / 60000);
  const hours = Math.floor(minutes / 60);
  const duration =
    hours > 0
      ? `${hours} ${t("playlist.hr")} ${minutes % 60} ${t("playlist.min")}`
      : `${minutes} ${t("playlist.min")}`;
  return `${t("profile.tracks", { count: trackCount })} · ${duration}`;
}

export function formatPlayedAgo(playedAt: number, t: Translate): string {
  const minutes = Math.max(1, Math.floor((Date.now() - playedAt) / 60000));
  if (minutes < 60) return t("profile.minutes_ago", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("profile.hours_ago", { count: hours });
  return t("profile.days_ago", { count: Math.floor(hours / 24) });
}

export function formatMonth(month: string, locale: string): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return month;
  const name = new Intl.DateTimeFormat(locale, {
    month: "long",
    timeZone: "UTC",
  }).format(date);
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}

export function weekdayLabels(locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { weekday: "short" });
  // 2024-01-01 is a monday
  return Array.from({ length: 7 }, (_, day) =>
    format.format(new Date(2024, 0, 1 + day)),
  );
}

export function formatFriendsSince(
  since: string | undefined,
  locale: string,
): string | null {
  if (!since) return null;
  const date = new Date(since);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

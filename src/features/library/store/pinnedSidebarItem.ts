export type PinnedSidebarKind = "album" | "artist" | "track";

export interface PinnedSidebarItem {
  key: string;
  kind: PinnedSidebarKind;
  id: string;
  title: string;
  subtitle?: string;
  coverUrl?: string;
  artistId?: string;
  durationMs?: number;
}

export type PinnedSidebarInput = Omit<PinnedSidebarItem, "key">;

export function pinnedSidebarItemKey(
  kind: PinnedSidebarKind,
  id: string,
): string {
  return `${kind}:${id}`;
}

function isPinnedSidebarKind(value: unknown): value is PinnedSidebarKind {
  return value === "album" || value === "artist" || value === "track";
}

export function normalizePinnedItem(
  input: PinnedSidebarInput,
): PinnedSidebarItem {
  const item: PinnedSidebarItem = {
    key: pinnedSidebarItemKey(input.kind, input.id),
    kind: input.kind,
    id: input.id,
    title: input.title,
  };
  if (typeof input.subtitle === "string" && input.subtitle.length > 0) {
    item.subtitle = input.subtitle;
  }
  if (
    typeof input.coverUrl === "string" &&
    input.coverUrl.length > 0 &&
    !input.coverUrl.startsWith("blob:")
  ) {
    item.coverUrl = input.coverUrl;
  }
  if (typeof input.artistId === "string" && input.artistId.length > 0) {
    item.artistId = input.artistId;
  }
  if (
    typeof input.durationMs === "number" &&
    Number.isFinite(input.durationMs) &&
    input.durationMs >= 0
  ) {
    item.durationMs = input.durationMs;
  }
  return item;
}

export function sanitizePinnedItems(raw: unknown): PinnedSidebarItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: PinnedSidebarItem[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const record = entry as Record<string, unknown>;
    if (
      !isPinnedSidebarKind(record.kind) ||
      typeof record.id !== "string" ||
      !record.id ||
      typeof record.title !== "string"
    ) {
      continue;
    }
    const normalized = normalizePinnedItem({
      kind: record.kind,
      id: record.id,
      title: record.title,
      subtitle:
        typeof record.subtitle === "string" ? record.subtitle : undefined,
      coverUrl:
        typeof record.coverUrl === "string" ? record.coverUrl : undefined,
      artistId:
        typeof record.artistId === "string" ? record.artistId : undefined,
      durationMs:
        typeof record.durationMs === "number" ? record.durationMs : undefined,
    });
    if (seen.has(normalized.key)) continue;
    seen.add(normalized.key);
    result.push(normalized);
  }
  return result;
}

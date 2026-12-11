export interface LyricsChanges {
  ids: string[];
  now: string;
  reset: boolean;
}

export interface LyricsChangeDeps {
  fetchChanges(since: string): Promise<LyricsChanges>;
  markStale(ids: string[]): Promise<void>;
  markAllStale(): Promise<void>;
  forgetMemory(ids: string[]): void;
  forgetAllMemory(): void;
  refreshCurrent(ids: ReadonlySet<string> | null): void;
  readCursor(): string | null;
  writeCursor(value: string): void;
  now(): number;
}

export const FIRST_SINCE = new Date(0).toISOString();
export const CURSOR_OVERLAP_MS = 60 * 1000;

export async function syncLyricsChanges(deps: LyricsChangeDeps): Promise<void> {
  const since = deps.readCursor() ?? FIRST_SINCE;
  const answer = await deps.fetchChanges(since);

  if (answer.reset) {
    await deps.markAllStale();
    deps.forgetAllMemory();
    deps.refreshCurrent(null);
  } else if (answer.ids.length > 0) {
    await deps.markStale(answer.ids);
    deps.forgetMemory(answer.ids);
    deps.refreshCurrent(new Set(answer.ids));
  }

  const served = Date.parse(answer.now);
  const next = Number.isNaN(served) ? deps.now() : served;
  deps.writeCursor(new Date(next - CURSOR_OVERLAP_MS).toISOString());
}

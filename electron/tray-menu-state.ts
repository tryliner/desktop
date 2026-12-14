export type TrayMenuPlayer = {
  title: string;
  artist: string;
  cover: string | null;
  playing: boolean;
};

export type TrayMenuState = {
  player: TrayMenuPlayer | null;
  overlayOpen: boolean;
};

const PLAYING_STATUSES = new Set(["playing", "loading", "buffering"]);

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

export function trayMenuPlayer(state: unknown): TrayMenuPlayer | null {
  if (!state || typeof state !== "object") return null;
  const { status, track } = state as { status?: unknown; track?: unknown };
  if (!track || typeof track !== "object") return null;
  const info = track as Record<string, unknown>;
  const title = text(info.title, 200);
  if (!title) return null;
  const cover = text(info.cover, 2000);
  return {
    title,
    artist: text(info.artist, 200),
    cover: cover.startsWith("https://") ? cover : null,
    playing: PLAYING_STATUSES.has(text(status, 20)),
  };
}

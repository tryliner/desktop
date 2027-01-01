import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LyricsCandidate } from "@/shared/contracts/lyrics";

const db = vi.hoisted(() => ({
  records: new Map<string, Record<string, unknown>>(),
}));
const device = vi.hoisted(() => ({
  copies: new Map<string, unknown>(),
  writes: [] as unknown[][],
}));

vi.mock("@/shared/storage/linerDb", () => ({
  linerDb: {
    getLyrics: async (id: string) => db.records.get(id) ?? null,
    putLyrics: async (record: { trackId: string }) => {
      db.records.set(record.trackId, record as never);
    },
    deleteLyrics: async (id: string) => {
      db.records.delete(id);
    },
    updateLyricsChecked: async (id: string) => {
      const record = db.records.get(id);
      if (!record) return;
      db.records.set(id, {
        ...record,
        lastCheckedAt: Date.now(),
        stale: undefined,
      });
    },
    markLyricsStale: async (ids: string[]) => {
      for (const id of ids) {
        const record = db.records.get(id);
        if (record)
          db.records.set(id, { ...record, stale: true, lastCheckedAt: 1 });
      }
    },
    markAllLyricsStale: async () => {
      for (const [id, record] of db.records) {
        db.records.set(id, { ...record, stale: true, lastCheckedAt: 1 });
      }
    },
  },
}));

vi.mock("@/shared/media/saved", () => ({
  isSavedTrack: (id: string) => device.copies.has(id),
  readSavedLyrics: async (id: string, isValid: (v: unknown) => boolean) => {
    const copy = device.copies.get(id);
    return isValid(copy) ? copy : null;
  },
}));

import {
  conditionalEtag,
  hasStoredLyrics,
  markAllLyricsStale,
  markLyricsChecked,
  markLyricsStale,
  needsServerCheck,
  readHeldLyrics,
  removeStoredLyrics,
  storeLyrics,
} from "./lyricsLibrary";

const HOUR = 60 * 60 * 1000;

function candidate(
  provider: string,
  syncLevel: LyricsCandidate["syncLevel"] = "word_level",
  content = "[00:01.00] Hello there",
): LyricsCandidate {
  return {
    provider,
    contentKind: "word_synced",
    syncLevel,
    quality: {
      total: 90,
      match: 30,
      content: 30,
      sync: 30,
      source: 0,
      reasons: [],
    },
    lyrics: { format: "lrc", content },
  } as LyricsCandidate;
}

beforeEach(() => {
  db.records.clear();
  device.copies.clear();
  device.writes.length = 0;
  Object.assign(globalThis, {
    window: {
      linerElectron: {
        savedTracksSetLyrics: vi.fn(async (...args: unknown[]) => {
          device.writes.push(args);
          return true;
        }),
      },
    },
  });
});

describe("what the library holds for a track", () => {
  it("prefers the cache record and carries its validator and flags", async () => {
    await storeLyrics("a", candidate("Liner Lyrics"), [], "etag-1");
    const held = await readHeldLyrics("a");
    expect(held?.origin).toBe("cache");
    expect(held?.etag).toBe("etag-1");
    expect(held?.stale).toBe(false);
  });

  it("falls back to the copy saved on the device when the cache has nothing", async () => {
    device.copies.set("b", candidate("Lrclib Stored"));
    const held = await readHeldLyrics("b");
    expect(held?.origin).toBe("device");
    expect(held?.candidate.provider).toBe("Lrclib Stored");
  });

  it("has nothing for a track nobody stored", async () => {
    expect(await readHeldLyrics("none")).toBeNull();
  });
});

describe("when the server must be asked", () => {
  const now = 1_000_000_000_000;
  const base = {
    trackId: "t",
    candidate: candidate("Liner Lyrics"),
    availableProviders: [],
    userLocked: false,
    stale: false,
    origin: "cache" as const,
  };

  it("is not needed for a recent check of a word-timed text", () => {
    expect(needsServerCheck({ ...base, lastCheckedAt: now - HOUR }, now)).toBe(
      false,
    );
  });

  it("is needed once a line-timed text is a few hours old", () => {
    const line = candidate("x", "line_level");
    expect(
      needsServerCheck(
        { ...base, candidate: line, lastCheckedAt: now - 7 * HOUR },
        now,
      ),
    ).toBe(true);
  });

  it("is always needed for a stale mark, whatever the last check says", () => {
    expect(
      needsServerCheck({ ...base, stale: true, lastCheckedAt: now }, now),
    ).toBe(true);
  });

  it("is always needed for a copy that comes from the device", () => {
    expect(
      needsServerCheck({ ...base, origin: "device", lastCheckedAt: now }, now),
    ).toBe(true);
  });

  it("is never needed for a text the user locked", () => {
    expect(
      needsServerCheck(
        { ...base, userLocked: true, stale: true, lastCheckedAt: 0 },
        now,
      ),
    ).toBe(false);
  });

  it("sends the validator only for a plain, not stale, cached text", () => {
    const held = { ...base, lastCheckedAt: now, etag: "e" };
    expect(conditionalEtag(held)).toBe("e");
    expect(conditionalEtag({ ...held, stale: true })).toBeUndefined();
    expect(conditionalEtag({ ...held, origin: "device" })).toBeUndefined();
  });
});

describe("keeping the stores in step", () => {
  it("writes the refreshed text back to the device copy of a saved track", async () => {
    device.copies.set("s", candidate("Lrclib Stored"));
    const fresh = candidate(
      "Liner Lyrics",
      "word_level",
      "[00:02.00] Edited text",
    );
    await storeLyrics("s", fresh, [], "e2");
    expect(device.writes).toEqual([["s", "found", fresh]]);
  });

  it("does not touch the device for a track that is not saved", async () => {
    await storeLyrics("plain", candidate("Liner Lyrics"), []);
    expect(device.writes).toEqual([]);
  });

  it("marks stale one track or all, and a check clears the mark", async () => {
    await storeLyrics("a", candidate("Liner Lyrics"), []);
    await storeLyrics("b", candidate("Liner Lyrics"), []);
    await markLyricsStale(["a"]);
    expect((await readHeldLyrics("a"))?.stale).toBe(true);
    expect((await readHeldLyrics("b"))?.stale).toBe(false);
    await markAllLyricsStale();
    expect((await readHeldLyrics("b"))?.stale).toBe(true);
    await markLyricsChecked("b");
    expect((await readHeldLyrics("b"))?.stale).toBe(false);
  });

  it("removes a track from the cache but leaves the device copy as the offline fallback", async () => {
    device.copies.set("s", candidate("Lrclib Stored"));
    await storeLyrics("s", candidate("Liner Lyrics"), []);
    expect(await hasStoredLyrics("s")).toBe(true);
    await removeStoredLyrics("s");
    expect(await hasStoredLyrics("s")).toBe(false);
    expect((await readHeldLyrics("s"))?.origin).toBe("device");
  });
});

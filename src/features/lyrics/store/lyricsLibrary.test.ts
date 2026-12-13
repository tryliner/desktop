import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LyricsCandidate } from "@/shared/contracts/lyrics";

const db = vi.hoisted(() => ({
  records: new Map<string, Record<string, unknown>>(),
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

import {
  conditionalEtag,
  markAllLyricsStale,
  markLyricsChecked,
  markLyricsStale,
  needsServerCheck,
  readHeldLyrics,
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
});

describe("what the library holds for a track", () => {
  it("prefers the cache record and carries its validator and flags", async () => {
    await storeLyrics("a", candidate("Liner Lyrics"), [], "etag-1");
    const held = await readHeldLyrics("a");
    expect(held?.origin).toBe("cache");
    expect(held?.etag).toBe("etag-1");
    expect(held?.stale).toBe(false);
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
});

import { describe, expect, it } from "vitest";
import type { HiddenItem } from "@/shared/api";
import { isHiddenTrack } from "./hiddenStore";

const item = (
  kind: "track" | "artist",
  id: string,
  title: string,
  artist: string,
): HiddenItem => ({
  id: `${kind}-${id}`,
  kind,
  track: {
    id,
    title,
    artists: [{ id: null, name: artist }],
    durationMs: 180000,
  },
  createdAt: "2026-11-21T12:00:00.000Z",
});

describe("isHiddenTrack", () => {
  it("hides every version and upload of a hidden song, not other songs by that artist", () => {
    const hidden = [item("track", "yt1", "type london", "ONDA ANDAR")];
    expect(
      isHiddenTrack(
        { id: "sc:9", title: "Type London (Slowed)", artists: "ONDA ANDAR" },
        hidden,
      ),
    ).toBe(true);
    expect(
      isHiddenTrack(
        { id: "yt1", title: "anything", artists: "Someone" },
        hidden,
      ),
    ).toBe(true);
    expect(
      isHiddenTrack(
        { id: "yt2", title: "herons", artists: "ONDA ANDAR" },
        hidden,
      ),
    ).toBe(false);
  });

  it("hides every track of a hidden artist, including features", () => {
    const hidden = [item("artist", "yt1", "type london", "ONDA ANDAR")];
    expect(
      isHiddenTrack(
        { id: "yt2", title: "herons", artists: "onda andar" },
        hidden,
      ),
    ).toBe(true);
    expect(
      isHiddenTrack(
        { id: "yt3", title: "collab", artists: "BIA, ONDA ANDAR" },
        hidden,
      ),
    ).toBe(true);
    expect(
      isHiddenTrack(
        { id: "yt4", title: "Дворы", artists: "ssshhhiiittt!" },
        hidden,
      ),
    ).toBe(false);
  });

  it("hides reuploads that only name a hidden artist in the title", () => {
    const hidden = [item("artist", "sc:1", "Gloom Room", "Sematary")];
    const upload = (title: string) =>
      isHiddenTrack({ id: "sc:2", title, artists: "some uploader" }, hidden);
    expect(upload("Sematary - Gloom Room (prod. Ghost Mountain)")).toBe(true);
    expect(upload("SEMATARY & GHOST MOUNTAIN – BURIAL")).toBe(true);
    expect(upload("Gloom Room - Sematary type beat")).toBe(false);
    expect(upload("Sematary tribute")).toBe(false);
  });
});

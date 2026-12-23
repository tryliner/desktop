import { describe, expect, it, vi } from "vitest";
import type { ClientPayload, RoomView } from "@/shared/realtime/protocol";
import { publishQueue } from "./publishQueue";

const room = { id: "r".repeat(128), version: 12 } as RoomView;
const track = {
  id: "song",
  title: "Песня 🎵".repeat(30),
  artists: [{ name: "Артист" }],
  durationMs: null,
};
type Part = ClientPayload<"room.queue.replace">;

describe("queue publication", () => {
  it("sends all 500 ordered entries in bounded UTF-8 frames", async () => {
    vi.useFakeTimers();
    try {
      const tracks = Array.from({ length: 500 }, (_, i) => ({
        ...track,
        id: String(i),
      }));
      const parts: Part[] = [];
      const request = vi.fn(async (type: string, payload: Part) => {
        const frame = JSON.stringify({
          v: 1,
          id: "c".repeat(64),
          type,
          payload,
        });
        expect(new TextEncoder().encode(frame).length).toBeLessThanOrEqual(
          16 * 1024,
        );
        expect(payload.offset).toBe(parts.flatMap((p) => p.tracks).length);
        parts.push(payload);
        return {
          version: payload.offset + payload.tracks.length === 500 ? 13 : 12,
        };
      });
      const done = publishQueue(
        request as unknown as Parameters<typeof publishQueue>[0],
        room,
        tracks,
        undefined,
        () => true,
      );
      await vi.runAllTimersAsync();
      await expect(done).resolves.toEqual({ version: 13 });
      expect(parts.flatMap((p) => p.tracks)).toEqual(tracks);
      expect(parts.length).toBeGreaterThan(1);
      expect(parts.length).toBeLessThan(50);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps a metadata outlier playable without exceeding the frame budget", async () => {
    const large = {
      ...track,
      artists: Array.from({ length: 10 }, () => ({
        name: "\u0001".repeat(200),
        id: "\u0002".repeat(128),
      })),
    };
    const request = vi.fn(async (_type: string, _payload: Part) => ({
      version: 13,
    }));
    await publishQueue(
      request as unknown as Parameters<typeof publishQueue>[0],
      room,
      [large, track],
      { positionMs: 0, playing: true },
      () => true,
    );
    const payload = request.mock.calls[0]![1];
    expect(payload.tracks.map(({ id }) => id)).toEqual([large.id, track.id]);
    expect(
      new TextEncoder().encode(JSON.stringify(payload)).length,
    ).toBeLessThan(16 * 1024);
  });

  it("stops an in-flight upload before the final part if the host leaves", async () => {
    vi.useFakeTimers();
    try {
      let active = true;
      const request = vi.fn(async () => ({ version: 12 }));
      const done = publishQueue(
        request as unknown as Parameters<typeof publishQueue>[0],
        room,
        Array.from({ length: 500 }, () => track),
        undefined,
        () => active,
      );
      active = false;
      await vi.runAllTimersAsync();
      await done;
      expect(request).toHaveBeenCalledTimes(12);
    } finally {
      vi.useRealTimers();
    }
  });
});

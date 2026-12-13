import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlayerState } from "./generated/PlayerState";
import { positionMs, sendAction, watchPlayer } from "./host";

const state = (rev: number, ack = 0): PlayerState => ({
  rev,
  loadId: 1,
  ack,
  status: "playing",
  trackId: "a",
  title: "a",
  durationMs: 200_000,
  anchor: { positionMs: 1_000, ageMs: 20, rate: 1 },
  volume: 1,
  error: null,
});

describe("host", () => {
  afterEach(() => {
    delete window.liner;
  });

  it("drops states older than the one already shown", () => {
    const send = vi.fn();
    window.liner = { send };
    const seen: number[] = [];
    watchPlayer((next) => seen.push(next.rev));
    for (const rev of [2, 1, 2, 3])
      window.liner.receive?.({ type: "state", state: state(rev) });
    expect(seen).toEqual([2, 3]);
    expect(send).toHaveBeenCalledWith('{"type":"subscribe"}');
  });

  it("numbers commands past what the host already handled", () => {
    window.liner = { send: vi.fn() };
    watchPlayer(() => {});
    window.liner.receive?.({ type: "state", state: state(1, 40) });
    expect(sendAction({ type: "next" })).toBe(41);
    expect(sendAction({ type: "next" })).toBe(42);
  });

  it("works out the position from the anchor", () => {
    expect(positionMs(state(1), 5_000, 5_500)).toBe(1_520);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlayerState } from "./generated/PlayerState";
import { listOutputs, positionMs, sendAction, watchPlayer } from "./host";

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
  outputId: null,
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

  it("routes device lists separately and can return to the default output", () => {
    const send = vi.fn();
    const outputs = vi.fn();
    const player = vi.fn();
    window.liner = { send };
    watchPlayer(player, outputs);
    listOutputs();
    expect(send).toHaveBeenLastCalledWith('{"type":"listOutputs"}');
    const devices = [{ id: "alsa:left", name: "Left" }];
    window.liner.receive?.({ type: "outputs", devices, error: null });
    expect(outputs).toHaveBeenCalledWith({
      type: "outputs",
      devices,
      error: null,
    });
    expect(player).not.toHaveBeenCalled();
    const id = sendAction({ type: "setOutput", id: null });
    expect(send).toHaveBeenLastCalledWith(
      JSON.stringify({
        type: "command",
        id,
        action: { type: "setOutput", id: null },
      }),
    );
  });

  it("works out the position from the anchor", () => {
    expect(positionMs(state(1), 5_000, 5_500)).toBe(1_520);
  });
});

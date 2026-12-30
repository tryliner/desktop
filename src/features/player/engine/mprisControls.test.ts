import { beforeEach, describe, expect, it, vi } from "vitest";
import { playerEngine, usePlayerStore } from "./playerEngine";
import { playerRuntime } from "./playerRuntime";
import type { Track } from "@/shared/types";

const track = (id: string, durationMs = 180_000): Track => ({
  id,
  title: `Track ${id}`,
  artists: "Artist",
  durationMs,
  coverUrl: `https://example.com/${id}.jpg`,
  playCount: 0,
});

describe("Player engine MPRIS controls", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    usePlayerStore.setState({
      status: "playing",
      queue: [track("1"), track("2")],
      currentIndex: 0,
      currentTrack: track("1"),
      positionMs: 30_000,
      durationMs: 180_000,
      repeat: "off",
      shuffle: false,
      error: null,
      seekRevision: 0,
    });
  });

  it("stops idempotently at the beginning while retaining the track", () => {
    const stopAtBeginning = vi
      .spyOn(playerRuntime!, "stopAtBeginning")
      .mockImplementation(() => {});

    playerEngine.stop();
    playerEngine.stop();

    const state = usePlayerStore.getState();
    expect(state.status).toBe("idle");
    expect(state.positionMs).toBe(0);
    expect(state.currentTrack?.id).toBe("1");
    expect(stopAtBeginning).toHaveBeenCalledTimes(1);

    const resume = vi
      .spyOn(playerRuntime!, "hasLoadedSourceFor")
      .mockReturnValue(true);
    const runtimeResume = vi
      .spyOn(playerRuntime!, "resume")
      .mockImplementation(() => {});
    playerEngine.resume();
    expect(resume).toHaveBeenCalledWith("1");
    expect(runtimeResume).toHaveBeenCalledTimes(1);
    expect(usePlayerStore.getState().status).toBe("playing");
  });

  it("preserves paused and stopped states when changing tracks", async () => {
    const loadAndPlay = vi
      .spyOn(playerRuntime!, "loadAndPlay")
      .mockResolvedValue(undefined);

    usePlayerStore.setState({ status: "paused" });
    await playerEngine.skipNextPreservingState();
    let state = usePlayerStore.getState();
    expect(state.currentTrack?.id).toBe("2");
    expect(state.currentIndex).toBe(1);
    expect(state.status).toBe("paused");
    expect(loadAndPlay).not.toHaveBeenCalled();

    await playerEngine.skipPreviousPreservingState();
    state = usePlayerStore.getState();
    expect(state.currentTrack?.id).toBe("1");
    expect(state.currentIndex).toBe(0);
    expect(state.status).toBe("paused");
    expect(loadAndPlay).not.toHaveBeenCalled();

    usePlayerStore.setState({ status: "playing" });
    await playerEngine.skipNextPreservingState();
    state = usePlayerStore.getState();
    expect(state.currentTrack?.id).toBe("2");
    expect(state.status).toBe("loading");
    expect(loadAndPlay).toHaveBeenCalledWith(
      expect.objectContaining({ id: "2" }),
    );
  });

  it("increments seekRevision for explicit seeks but not MPRIS seeks", () => {
    usePlayerStore.setState({ status: "paused", positionMs: 10_000 });
    vi.spyOn(playerRuntime!, "hasLoadedSourceFor").mockReturnValue(true);
    const runtimeSeek = vi
      .spyOn(playerRuntime!, "seek")
      .mockImplementation(() => {});

    playerEngine.seekFromMpris(10_500);
    let state = usePlayerStore.getState();
    expect(state.positionMs).toBe(10_500);
    expect(state.seekRevision).toBe(0);
    expect(runtimeSeek).toHaveBeenLastCalledWith(10_500);

    playerEngine.seek(10_600);
    state = usePlayerStore.getState();
    expect(state.positionMs).toBe(10_600);
    expect(state.seekRevision).toBe(1);
    expect(runtimeSeek).toHaveBeenLastCalledWith(10_600);
  });
});

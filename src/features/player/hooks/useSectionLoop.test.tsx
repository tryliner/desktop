import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Track } from "@/shared/types";

const { seek } = vi.hoisted(() => ({ seek: vi.fn() }));

vi.mock("../engine/playerEngine", () => ({ playerEngine: { seek } }));

import { usePlayerStore } from "../store/playerStore";
import { useSectionLoopStore } from "../store/sectionLoopStore";
import { useSectionLoop } from "./useSectionLoop";

function track(id: string): Track {
  return {
    id,
    title: id,
    artists: "",
    coverUrl: "",
    durationMs: 180_000,
    playCount: 0,
  };
}

function Probe() {
  useSectionLoop();
  return null;
}

const playAt = (positionMs: number) => usePlayerStore.setState({ positionMs });

describe("useSectionLoop", () => {
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    seek.mockReset();
    seek.mockImplementation(playAt);
    usePlayerStore.setState({
      currentTrack: track("a"),
      positionMs: 12_000,
      durationMs: 180_000,
      status: "playing",
      playbackRate: 1,
    });
    useSectionLoopStore.setState({
      section: { startMs: 10_000, endMs: 20_000 },
    });
    root = createRoot(document.createElement("div"));
    act(() => root.render(<Probe />));
  });

  afterEach(() => {
    act(() => root.unmount());
    useSectionLoopStore.getState().clear();
    usePlayerStore.getState().resetPlayback();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("goes back to the start right when the end is reached", () => {
    playAt(19_800);
    vi.advanceTimersByTime(199);
    expect(seek).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(seek).toHaveBeenCalledExactlyOnceWith(10_000);
  });

  it("reaches the end sooner at a higher speed", () => {
    usePlayerStore.setState({ playbackRate: 2, positionMs: 19_800 });
    vi.advanceTimersByTime(100);
    expect(seek).toHaveBeenCalledExactlyOnceWith(10_000);
  });

  it("starts looping as soon as the end is marked", () => {
    useSectionLoopStore.setState({
      section: { startMs: 5_000, endMs: null },
    });
    useSectionLoopStore.getState().markNext(12_000);
    expect(seek).toHaveBeenCalledExactlyOnceWith(5_000);
  });

  it("loops before the track itself ends", () => {
    useSectionLoopStore.setState({
      section: { startMs: 10_000, endMs: 180_000 },
    });
    playAt(179_700);
    expect(seek).toHaveBeenCalledExactlyOnceWith(10_000);
  });

  it("waits while paused", () => {
    playAt(19_800);
    usePlayerStore.setState({ status: "paused" });
    vi.advanceTimersByTime(1_000);
    expect(seek).not.toHaveBeenCalled();
  });

  it("does nothing until the end is marked", () => {
    useSectionLoopStore.setState({
      section: { startMs: 10_000, endMs: null },
    });
    playAt(60_000);
    vi.advanceTimersByTime(1_000);
    expect(seek).not.toHaveBeenCalled();
  });

  it("forgets the section when the track changes", () => {
    usePlayerStore.setState({ currentTrack: track("b"), positionMs: 0 });
    expect(useSectionLoopStore.getState().section).toBeNull();
  });
});

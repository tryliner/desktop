import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SleepTimer } from "./sleepTimer";

function setup() {
  const playback = {
    remainingMs: vi.fn(() => Infinity),
    setGain: vi.fn<(gain: number) => void>(),
    pause: vi.fn(),
  };
  return { timer: new SleepTimer(playback), playback };
}

describe("Sleep timer", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("fades only at the end and pauses before restoring normal gain", () => {
    const { timer, playback } = setup();
    playback.pause.mockImplementation(() =>
      expect(playback.setGain).toHaveBeenLastCalledWith(0),
    );
    timer.startMinutes(15);
    vi.advanceTimersByTime(894_999);
    expect(playback.setGain).toHaveBeenLastCalledWith(1);
    vi.advanceTimersByTime(2500);
    expect(playback.setGain.mock.lastCall?.[0]).toBeCloseTo(0.5, 1);
    vi.advanceTimersByTime(2501);
    expect(playback.pause).toHaveBeenCalledTimes(1);
    expect(playback.setGain).toHaveBeenLastCalledWith(1);
    expect(timer.store.getState().schedule).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("replaces a deadline and cancels a running fade", () => {
    const { timer, playback } = setup();
    timer.startMinutes(15);
    timer.startMinutes(30);
    vi.advanceTimersByTime(30 * 60_000 - 1000);
    expect(playback.pause).not.toHaveBeenCalled();
    timer.cancel();
    vi.advanceTimersByTime(60_000);
    expect(playback.pause).not.toHaveBeenCalled();
    expect(playback.setGain).toHaveBeenLastCalledWith(1);
  });

  it("follows seeks and waits for the selected track's actual end", () => {
    const { timer, playback } = setup();
    playback.remainingMs.mockReturnValue(1000);
    timer.endAfterTrack("first");
    expect(playback.setGain).toHaveBeenLastCalledWith(0.2);
    playback.remainingMs.mockReturnValue(15000);
    vi.advanceTimersByTime(80);
    expect(playback.setGain).toHaveBeenLastCalledWith(1);
    vi.advanceTimersByTime(18000);
    expect(timer.onTrackEnd("other")).toBe(false);
    expect(playback.pause).not.toHaveBeenCalled();
    expect(timer.onTrackEnd("first")).toBe(true);
    expect(timer.onTrackEnd("first")).toBe(false);
    expect(playback.pause).toHaveBeenCalledOnce();
  });

  it("cancels track mode on a manual skip and retains a minute timer across tracks", () => {
    const { timer, playback } = setup();
    timer.endAfterTrack("first");
    timer.trackChanged("other");
    expect(timer.store.getState().schedule).toBeNull();
    timer.startMinutes(60);
    timer.trackChanged("next");
    expect(timer.onTrackEnd("next")).toBe(false);
    expect(timer.store.getState().schedule?.kind).toBe("minutes");
    vi.advanceTimersByTime(3_600_000);
    expect(playback.pause).toHaveBeenCalledOnce();
  });
});

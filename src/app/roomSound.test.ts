import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStore } from "zustand";
import type { RoomView } from "@/shared/realtime/protocol";
import { EQ_BANDS, FLAT_EQ } from "@/shared/playback/engine/equalizer";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import { bindRoomSound } from "./roomSound";

const speedPitch = {
  playbackRate: 1.5,
  pitchSemitones: -3,
  isPitchLinked: false,
};

function room(control: "none" | "forbidden" | "granted" = "none"): RoomView {
  return {
    id: "room",
    hostId: "host",
    createdAt: 0,
    version: 1,
    hostOnline: true,
    settings: { controlMode: "host", maxMembers: 50 },
    members: [
      {
        userId: "listener",
        displayName: "Listener",
        avatarUrl: null,
        joinedAt: 0,
        online: true,
        control,
        muted: false,
      },
    ],
    invites: [],
    current: null,
    queue: [],
    sound: {
      reverb: false,
      level: 0.35,
      eq: { on: false, bands: EQ_BANDS, gains: FLAT_EQ },
    },
    playback: {
      itemId: null,
      positionMs: 0,
      serverTime: 0,
      playing: false,
      speedPitch,
    },
  };
}

const rooms = createStore<{ room: RoomView | null }>(() => ({ room: null }));
let stop: () => void;
const request = vi.fn().mockResolvedValue({ version: 2 });
const initial = usePlayerStore.getState();

beforeEach(() => {
  vi.useFakeTimers();
  request.mockClear();
  rooms.setState({ room: null });
  usePlayerStore.setState(initial);
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe("room sound", () => {
  it("applies snapshots without echo, ignores local commands and restores personal audio on leave", () => {
    playerEngine.setPlaybackRate(1.25);
    const personal = usePlayerStore.getState().globalSpeedPitch;
    rooms.setState({ room: room() });
    stop = bindRoomSound(rooms, { request }, () => "listener");
    playerEngine.setPlaybackRate(2);
    playerEngine.setIsPitchLinked(true);
    playerEngine.setPitchSemitones(10);
    playerEngine.resetSpeedAndPitch();
    usePlayerStore.getState().applyTrackAudioSettings("track", true);
    expect(usePlayerStore.getState()).toMatchObject({
      ...speedPitch,
      roomSpeedLocked: true,
    });
    const next = room();
    next.playback.speedPitch = { ...speedPitch, playbackRate: 0.75 };
    rooms.setState({ room: next });
    expect(usePlayerStore.getState().playbackRate).toBe(0.75);
    vi.advanceTimersByTime(500);
    expect(request).not.toHaveBeenCalled();
    rooms.setState({ room: null });
    expect(usePlayerStore.getState()).toMatchObject({
      ...personal,
      roomSpeedLocked: null,
    });
  });

  it("coalesces linked edits for the host without overwriting local settings", () => {
    stop = bindRoomSound(rooms, { request }, () => "host");
    rooms.setState({ room: room() });
    playerEngine.setIsPitchLinked(true);
    playerEngine.setPlaybackRate(1.25);
    vi.advanceTimersByTime(500);
    expect(request.mock.calls).toEqual([
      [
        "room.speedPitch",
        { playbackRate: 1.25, pitchSemitones: 3.9, isPitchLinked: true },
      ],
    ]);
    expect(usePlayerStore.getState().globalSpeedPitch).toEqual(
      initial.globalSpeedPitch,
    );
  });

  it("shares the equalizer and the reverb and gives the personal ones back", () => {
    playerEngine.setIsEqEnabled(true);
    playerEngine.setEqGains(EQ_BANDS.map(() => 3));
    stop = bindRoomSound(rooms, { request }, () => "host");
    rooms.setState({ room: room() });
    expect(usePlayerStore.getState()).toMatchObject({
      isEqEnabled: false,
      eqGains: FLAT_EQ,
    });
    const gains = EQ_BANDS.map(() => 6);
    playerEngine.setIsEqEnabled(true);
    playerEngine.setEqGains(gains);
    playerEngine.setIsReverbEnabled(true);
    vi.advanceTimersByTime(200);
    const sound = {
      reverb: true,
      level: 0.35,
      eq: { on: true, bands: EQ_BANDS, gains },
    };
    expect(request.mock.calls).toEqual([["room.sound", sound]]);
    usePlayerStore.getState().applyTrackAudioSettings("next", true);
    rooms.setState({ room: { ...room(), version: 2 } });
    expect(usePlayerStore.getState().eqGains).toEqual(gains);
    rooms.setState({ room: { ...room(), version: 3, sound } });
    vi.advanceTimersByTime(1000);
    expect(usePlayerStore.getState().eqGains).toEqual(gains);
    rooms.setState({ room: null });
    expect(usePlayerStore.getState()).toMatchObject({
      isEqEnabled: true,
      eqGains: EQ_BANDS.map(() => 3),
      isReverbEnabled: false,
    });
  });

  it("cancels a queued edit on permission loss and rolls back rejected changes", async () => {
    stop = bindRoomSound(rooms, { request }, () => "listener");
    rooms.setState({ room: room("granted") });
    playerEngine.setPitchSemitones(4);
    rooms.setState({ room: room("forbidden") });
    vi.advanceTimersByTime(500);
    expect(request).not.toHaveBeenCalled();
    expect(usePlayerStore.getState()).toMatchObject(speedPitch);

    rooms.setState({ room: room("granted") });
    request.mockRejectedValueOnce(new Error("not allowed"));
    playerEngine.setPitchSemitones(2);
    await vi.advanceTimersByTimeAsync(500);
    expect(request).toHaveBeenCalledWith("room.speedPitch", {
      ...speedPitch,
      pitchSemitones: 2,
    });
    expect(usePlayerStore.getState()).toMatchObject(speedPitch);
  });
});

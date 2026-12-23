import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlaybackSound } from "@/shared/realtime/protocol";
import { usePlayerStore } from "../store/playerStore";
import { EQ_BANDS, FLAT_EQ } from "./equalizer";
import { playerEngine } from "./playerEngine";
import { applySound, soundOf } from "./sound";

const own = () => soundOf(usePlayerStore.getState());

beforeEach(() => {
  playerEngine.setRemote(null);
  usePlayerStore.setState({
    playbackRate: 1,
    pitchSemitones: 0,
    isPitchLinked: true,
    isReverbEnabled: false,
    reverbLevel: 0.35,
    isEqEnabled: false,
    eqGains: FLAT_EQ,
    trackAudioOverrides: {},
    currentTrack: { id: "a", title: "a", artist: "a" } as never,
  });
});

describe("the sound a phone asks for", () => {
  it("is taken as it is, with nothing worked out again", () => {
    const next: PlaybackSound = {
      ...own(),
      rate: 1.25,
      pitch: -3,
      linked: false,
      reverb: true,
      level: 0.6,
      own: true,
      eq: {
        on: true,
        bands: EQ_BANDS,
        gains: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        own: true,
      },
    };
    applySound(next);
    expect(own()).toEqual(next);
  });
});

describe("the sound of the phone that plays", () => {
  it("is changed there and the computer keeps its own", () => {
    const phone: PlaybackSound = {
      ...own(),
      eq: { on: false, bands: [60, 1000], gains: [0, 0], own: null },
    };
    const command = vi.fn();
    playerEngine.setRemote({ command, sound: () => phone, load: vi.fn() });
    playerEngine.setPlaybackRate(1.25);
    playerEngine.setEqGains([3, -1]);
    expect(command.mock.calls.map(([sent]) => sent)).toMatchObject([
      { type: "sound", trackId: "a", sound: { rate: 1.25, pitch: 3.9 } },
      { type: "sound", sound: { eq: { gains: [3, -1], bands: [60, 1000] } } },
    ]);
    expect(own()).toMatchObject({ rate: 1, eq: { gains: FLAT_EQ } });
    playerEngine.setRemote(null);
  });
});

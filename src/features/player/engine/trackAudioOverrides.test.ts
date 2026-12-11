import { beforeEach, describe, expect, it } from "vitest";
import type { Track } from "@/shared/types";
import { usePlayerStore } from "../store/playerStore";
import { FLAT_EQ } from "./equalizer";
import { playerEngine } from "./playerEngine";
import {
  DEFAULT_EQ,
  DEFAULT_SPEED_PITCH,
  MAX_TRACK_AUDIO_OVERRIDES,
  normalizeTrackAudioOverrides,
  upsertTrackSpeedPitchOverride,
  type TrackAudioOverrides,
} from "./trackAudioOverrides";

function makeTrack(id: string): Track {
  return {
    id,
    title: `Track ${id}`,
    artists: "Artist",
    durationMs: 180_000,
    coverUrl: "",
    playCount: 0,
  };
}

describe("trackAudioOverrides", () => {
  beforeEach(() => {
    usePlayerStore.setState({
      currentTrack: null,
      playbackRate: 1,
      pitchSemitones: 0,
      isPitchLinked: true,
      keepSpeedAcrossTracks: true,
      isReverbEnabled: false,
      reverbLevel: 0.35,
      isEqEnabled: false,
      eqGains: [...FLAT_EQ],
      globalSpeedPitch: { ...DEFAULT_SPEED_PITCH },
      globalEq: { ...DEFAULT_EQ, eqGains: [...FLAT_EQ] },
      trackAudioOverrides: {},
    });
  });

  it("saves and restores per-track speed/pitch without mutating global settings", () => {
    const trackA = makeTrack("a");
    const trackB = makeTrack("b");

    usePlayerStore.getState().setCurrentTrack(trackA, 0);
    playerEngine.setPlaybackRate(0.85);
    playerEngine.setIsReverbEnabled(true);
    playerEngine.setReverbLevel(0.6);
    playerEngine.setTrackSpeedPitchSaved(true);

    expect(usePlayerStore.getState().globalSpeedPitch.playbackRate).toBe(0.85);

    playerEngine.setPlaybackRate(0.8);
    expect(usePlayerStore.getState().globalSpeedPitch.playbackRate).toBe(0.85);
    expect(
      usePlayerStore.getState().trackAudioOverrides["a"]?.speedPitch
        ?.playbackRate,
    ).toBe(0.8);

    usePlayerStore.getState().setCurrentTrack(trackB, 1);
    usePlayerStore.getState().applyTrackAudioSettings(trackB.id, true);

    expect(usePlayerStore.getState().playbackRate).toBe(0.85);
    expect(usePlayerStore.getState().isReverbEnabled).toBe(true);

    usePlayerStore.getState().setCurrentTrack(trackA, 0);
    usePlayerStore.getState().applyTrackAudioSettings(trackA.id, true);

    expect(usePlayerStore.getState().playbackRate).toBe(0.8);
    expect(usePlayerStore.getState().reverbLevel).toBe(0.6);
  });

  it("applies saved speed/pitch even when keepSpeedAcrossTracks is false", () => {
    const trackA = makeTrack("a");
    const trackB = makeTrack("b");

    usePlayerStore.getState().setKeepSpeedAcrossTracks(false);
    usePlayerStore.getState().setCurrentTrack(trackA, 0);
    playerEngine.setPlaybackRate(1.25);
    playerEngine.setTrackSpeedPitchSaved(true);

    usePlayerStore.getState().setCurrentTrack(trackB, 1);
    usePlayerStore.getState().applyTrackAudioSettings(trackB.id, true);
    expect(usePlayerStore.getState().playbackRate).toBe(1);
    expect(usePlayerStore.getState().pitchSemitones).toBe(0);

    usePlayerStore.getState().setCurrentTrack(trackA, 0);
    usePlayerStore.getState().applyTrackAudioSettings(trackA.id, true);
    expect(usePlayerStore.getState().playbackRate).toBe(1.25);
  });

  it("saves and restores per-track EQ independently from speed/pitch", () => {
    const trackA = makeTrack("a");
    const trackB = makeTrack("b");
    const bassCurve = [4, 3, 2, 0, 0, 0, 0, 0, 0, 0];

    usePlayerStore.getState().setCurrentTrack(trackA, 0);
    playerEngine.setIsEqEnabled(true);
    playerEngine.setEqGains(bassCurve);
    playerEngine.setTrackEqSaved(true);

    usePlayerStore.getState().setCurrentTrack(trackB, 1);
    usePlayerStore.getState().applyTrackAudioSettings(trackB.id, true);
    expect(usePlayerStore.getState().isEqEnabled).toBe(true);
    expect(usePlayerStore.getState().eqGains).toEqual(bassCurve);

    playerEngine.setIsEqEnabled(false);
    playerEngine.setEqGains([...FLAT_EQ]);

    usePlayerStore.getState().setCurrentTrack(trackA, 0);
    usePlayerStore.getState().applyTrackAudioSettings(trackA.id, true);
    expect(usePlayerStore.getState().isEqEnabled).toBe(true);
    expect(usePlayerStore.getState().eqGains).toEqual(bassCurve);
    expect(
      usePlayerStore.getState().trackAudioOverrides["a"]?.speedPitch,
    ).toBeUndefined();
  });

  it("deletes override when unsaved and keeps live audio synced to global", () => {
    const trackA = makeTrack("a");
    usePlayerStore.getState().setCurrentTrack(trackA, 0);
    playerEngine.setPlaybackRate(1.3);
    playerEngine.setTrackSpeedPitchSaved(true);
    expect(usePlayerStore.getState().trackAudioOverrides["a"]).toBeDefined();

    playerEngine.setTrackSpeedPitchSaved(false);
    expect(usePlayerStore.getState().trackAudioOverrides["a"]).toBeUndefined();
    expect(usePlayerStore.getState().globalSpeedPitch.playbackRate).toBe(1.3);
  });

  it("normalizes invalid entries and caps override count", () => {
    const normalized = normalizeTrackAudioOverrides({
      bad: null,
      empty: { updatedAt: 10 },
      valid: {
        eq: { isEqEnabled: true, eqGains: [1, 2, 3] },
        updatedAt: 50,
      },
    });
    expect(normalized.bad).toBeUndefined();
    expect(normalized.empty).toBeUndefined();
    expect(normalized.valid?.eq?.eqGains).toHaveLength(10);

    let many: TrackAudioOverrides = {};
    for (let i = 0; i < MAX_TRACK_AUDIO_OVERRIDES + 5; i++) {
      many = upsertTrackSpeedPitchOverride(many, `t-${i}`, DEFAULT_SPEED_PITCH);
    }
    expect(Object.keys(many)).toHaveLength(MAX_TRACK_AUDIO_OVERRIDES);
  });
});

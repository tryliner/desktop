import type { PlaybackSound } from "@/shared/realtime/protocol";
import { usePlayerStore } from "../store/playerStore";
import { EQ_BANDS, clampEqGain, sameEqGains } from "./equalizer";
import { fitGains } from "./fitGains";
import { pitchShifter } from "./pitchShifter";

type Store = ReturnType<typeof usePlayerStore.getState>;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const pitchOf = (rate: number) => Number((12 * Math.log2(rate)).toFixed(1));

let last: PlaybackSound | null = null;

export function soundOf(state: Store): PlaybackSound {
  const override = state.currentTrack
    ? state.trackAudioOverrides?.[state.currentTrack.id]
    : undefined;
  const next: PlaybackSound = {
    rate: clamp(state.playbackRate, 0.5, 2),
    pitch: clamp(state.pitchSemitones, -12, 12),
    linked: state.isPitchLinked,
    reverb: state.isReverbEnabled,
    level: state.reverbLevel,
    keep: state.keepSpeedAcrossTracks,
    own: state.roomSpeedLocked === null && !!override?.speedPitch,
    eq: {
      on: state.isEqEnabled,
      bands: EQ_BANDS,
      gains: state.eqGains,
      own: state.roomSpeedLocked === null ? !!override?.eq : null,
    },
  };
  if (JSON.stringify(next) !== JSON.stringify(last)) last = next;
  return last!;
}

export function withRate(
  sound: PlaybackSound,
  value: number,
): Partial<PlaybackSound> {
  const rate = clamp(Number(value.toFixed(2)), 0.5, 2);
  return sound.linked ? { rate, pitch: pitchOf(rate) } : { rate };
}

export function withPitch(
  sound: PlaybackSound,
  value: number,
): Partial<PlaybackSound> {
  const pitch = clamp(Number(value.toFixed(1)), -12, 12);
  if (!sound.linked) return { pitch };
  return {
    pitch,
    rate: clamp(Number(Math.pow(2, pitch / 12).toFixed(2)), 0.5, 2),
  };
}

export const withLink = (
  sound: PlaybackSound,
  linked: boolean,
): Partial<PlaybackSound> =>
  linked ? { linked, pitch: pitchOf(sound.rate) } : { linked };

export function applySound(next: PlaybackSound): void {
  const store = usePlayerStore.getState();
  if (store.roomSpeedLocked) return;
  const before = soundOf(store);
  pitchShifter.resumeContext();
  if (next.keep !== before.keep) store.setKeepSpeedAcrossTracks(next.keep);
  if (next.own !== before.own) store.setTrackSpeedPitchSaved(next.own);
  if (next.eq.own !== null && next.eq.own !== before.eq.own)
    store.setTrackEqSaved(next.eq.own);
  if (next.linked !== before.linked) store.setIsPitchLinked(next.linked);
  if (next.rate !== before.rate) store.setPlaybackRate(next.rate);
  if (next.pitch !== before.pitch) store.setPitchSemitones(next.pitch);
  if (next.reverb !== before.reverb) store.setIsReverbEnabled(next.reverb);
  if (next.level !== before.level) store.setReverbLevel(next.level);
  const gains = fitGains(next.eq.bands, next.eq.gains, EQ_BANDS).map(
    clampEqGain,
  );
  if (!sameEqGains(gains, before.eq.gains)) store.setEqGains(gains);
  if (next.eq.on !== before.eq.on) store.setIsEqEnabled(next.eq.on);
}

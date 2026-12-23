import { usePlayerStore } from "../store/playerStore";
import { pitchShifter } from "./pitchShifter";
import { EQ_MAX_CUSTOM_PRESETS, EQ_PRESET_NAME_MAX } from "./equalizer";

export function setPlaybackRate(rate: number): void {
  pitchShifter.resumeContext();
  const clampedRate = Math.min(2.0, Math.max(0.5, Number(rate.toFixed(2))));
  const store = usePlayerStore.getState();
  if (store.isPitchLinked) {
    const semitones = Number((12 * Math.log2(clampedRate)).toFixed(1));
    store.setPitchSemitones(semitones);
  }
  store.setPlaybackRate(clampedRate);
}

export function setPitchSemitones(semitones: number): void {
  pitchShifter.resumeContext();
  const clampedSemitones = Math.min(
    12,
    Math.max(-12, Number(semitones.toFixed(1))),
  );
  const store = usePlayerStore.getState();
  if (store.isPitchLinked) {
    const rate = Number(Math.pow(2, clampedSemitones / 12).toFixed(2));
    const clampedRate = Math.min(2.0, Math.max(0.5, rate));
    store.setPlaybackRate(clampedRate);
  }
  store.setPitchSemitones(clampedSemitones);
}

export function setIsPitchLinked(linked: boolean): void {
  pitchShifter.resumeContext();
  const store = usePlayerStore.getState();
  store.setIsPitchLinked(linked);
  if (linked) {
    const rate = store.playbackRate ?? 1;
    const semitones = Number((12 * Math.log2(rate)).toFixed(1));
    store.setPitchSemitones(semitones);
  }
}

export function setIsReverbEnabled(enabled: boolean): void {
  pitchShifter.resumeContext();
  usePlayerStore.getState().setIsReverbEnabled(enabled);
}

export function setReverbLevel(level: number): void {
  pitchShifter.resumeContext();
  usePlayerStore.getState().setReverbLevel(level);
}

export function setIsEqEnabled(enabled: boolean): void {
  pitchShifter.resumeContext();
  usePlayerStore.getState().setIsEqEnabled(enabled);
}

export function setEqGains(gains: number[]): void {
  pitchShifter.resumeContext();
  usePlayerStore.getState().setEqGains(gains);
}

export function saveEqPreset(name: string, gains?: number[]): void {
  const store = usePlayerStore.getState();
  const trimmed = name.trim().slice(0, EQ_PRESET_NAME_MAX);
  if (!trimmed) return;
  const others = store.eqCustomPresets.filter(
    (preset) => preset.name.toLowerCase() !== trimmed.toLowerCase(),
  );
  if (others.length >= EQ_MAX_CUSTOM_PRESETS) return;
  store.setEqCustomPresets([
    ...others,
    {
      id: crypto.randomUUID(),
      name: trimmed,
      gains: [...(gains ?? store.eqGains)],
    },
  ]);
}

export function deleteEqPreset(id: string): void {
  const store = usePlayerStore.getState();
  store.setEqCustomPresets(
    store.eqCustomPresets.filter((preset) => preset.id !== id),
  );
}

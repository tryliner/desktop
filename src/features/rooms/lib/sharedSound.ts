import { EQ_BANDS } from "@/shared/playback/engine/equalizer";
import { soundOf } from "@/shared/playback/engine/sound";
import { fitGains } from "@/shared/playback/engine/fitGains";
import { outputOf } from "@/shared/playback/link/devices";
import { playbackLink } from "@/shared/playback/link";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import type { RoomSound, RoomSpeedPitch } from "@/shared/realtime/protocol";

export type SharedAudio = Pick<
  ReturnType<typeof usePlayerStore.getState>,
  | "playbackRate"
  | "pitchSemitones"
  | "isPitchLinked"
  | "isReverbEnabled"
  | "reverbLevel"
  | "isEqEnabled"
  | "eqGains"
>;

export const sharedSpeed = (state: SharedAudio): RoomSpeedPitch => ({
  playbackRate: state.playbackRate,
  pitchSemitones: state.pitchSemitones,
  isPitchLinked: state.isPitchLinked,
});

export const sharedSound = (state: SharedAudio): RoomSound => ({
  reverb: state.isReverbEnabled,
  level: state.reverbLevel,
  eq: { on: state.isEqEnabled, bands: EQ_BANDS, gains: state.eqGains },
});

export function sharedStart() {
  const { view } = playbackLink;
  const far = view.role === "remote" ? outputOf(view)?.sound : null;
  const sound = far ?? soundOf(usePlayerStore.getState());
  return {
    speedPitch: {
      playbackRate: sound.rate,
      pitchSemitones: sound.pitch,
      isPitchLinked: sound.linked,
    },
    sound: {
      reverb: sound.reverb,
      level: sound.level,
      eq: {
        on: sound.eq.on,
        bands: EQ_BANDS,
        gains: fitGains(sound.eq.bands, sound.eq.gains, EQ_BANDS),
      },
    },
  };
}

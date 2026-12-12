import { usePlayerStore } from "../store/playerStore";
import { pitchShifter } from "./pitchShifter";
import {
  applyAudioSink,
  evaluateOutputChange,
  listAudioOutputDevices,
  SYSTEM_DEFAULT_DEVICE_ID,
  type AudioOutputSnapshot,
} from "./audioOutput";
import { bestEffort } from "@/shared/lib/bestEffort";

export class OutputDeviceRouter {
  private lastOutputSnapshot: AudioOutputSnapshot | null = null;
  private deviceChangeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly audio: HTMLAudioElement,
    private readonly onOutputLost: () => void,
  ) {}

  async apply(deviceId: string) {
    const target = deviceId || SYSTEM_DEFAULT_DEVICE_ID;
    pitchShifter.setPreferredSinkId(target);
    const result = await applyAudioSink(
      this.audio,
      pitchShifter.getContext(),
      target,
    );
    if (
      result.fellBackToDefault &&
      usePlayerStore.getState().audioOutputDeviceId !== SYSTEM_DEFAULT_DEVICE_ID
    ) {
      usePlayerStore
        .getState()
        .setAudioOutputDeviceId(SYSTEM_DEFAULT_DEVICE_ID);
    }
  }

  watch() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices) return;

    const handleChange = async () => {
      const next = await listAudioOutputDevices();
      const selected = usePlayerStore.getState().audioOutputDeviceId;
      const { shouldPause, fallbackToDefault } = evaluateOutputChange(
        this.lastOutputSnapshot,
        next,
        selected,
      );
      this.lastOutputSnapshot = next;

      if (fallbackToDefault) {
        usePlayerStore
          .getState()
          .setAudioOutputDeviceId(SYSTEM_DEFAULT_DEVICE_ID);
        await this.apply(SYSTEM_DEFAULT_DEVICE_ID);
      }

      if (
        shouldPause &&
        usePlayerStore.getState().pauseOnDeviceChange &&
        !this.audio.paused &&
        usePlayerStore.getState().status === "playing"
      ) {
        this.onOutputLost();
      }
    };

    const onDeviceChange = () => {
      if (this.deviceChangeTimer) {
        clearTimeout(this.deviceChangeTimer);
      }
      this.deviceChangeTimer = setTimeout(() => {
        this.deviceChangeTimer = null;
        void handleChange();
      }, 150);
    };

    bestEffort(() => {
      navigator.mediaDevices.addEventListener("devicechange", onDeviceChange);
      void listAudioOutputDevices().then((snapshot) => {
        this.lastOutputSnapshot = snapshot;
      });
    });
  }
}

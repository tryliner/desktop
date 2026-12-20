import { createStore } from "zustand/vanilla";

type Minutes = 15 | 30 | 60;
export type SleepSchedule =
  | { kind: "minutes"; minutes: Minutes; deadline: number }
  | { kind: "track"; trackId: string };

interface SleepPlayback {
  remainingMs: (trackId: string) => number;
  setGain: (gain: number) => void;
  pause: () => void;
}

const FADE_MS = 5000;

export class SleepTimer {
  readonly store = createStore<{ schedule: SleepSchedule | null }>(() => ({
    schedule: null,
  }));
  private timeout: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly playback: SleepPlayback) {}

  startMinutes(minutes: Minutes) {
    this.start({
      kind: "minutes",
      minutes,
      deadline: Date.now() + minutes * 60_000,
    });
  }

  endAfterTrack(trackId: string) {
    this.start({ kind: "track", trackId });
  }

  cancel() {
    clearTimeout(this.timeout);
    this.timeout = undefined;
    this.store.setState({ schedule: null });
    this.playback.setGain(1);
  }

  trackChanged(trackId: string | null) {
    const { schedule } = this.store.getState();
    if (schedule?.kind === "track" && schedule.trackId !== trackId)
      this.cancel();
  }

  onTrackEnd(trackId: string) {
    const { schedule } = this.store.getState();
    if (!schedule) return false;
    if (
      schedule.kind === "track"
        ? schedule.trackId !== trackId
        : Date.now() < schedule.deadline
    )
      return false;
    this.finish();
    return true;
  }

  private start(schedule: SleepSchedule) {
    clearTimeout(this.timeout);
    this.store.setState({ schedule });
    this.tick();
  }

  private finish() {
    this.playback.setGain(0);
    this.playback.pause();
    this.cancel();
  }

  private tick = () => {
    const { schedule } = this.store.getState();
    if (!schedule) return;
    const timed = schedule.kind === "minutes";
    const remaining = timed
      ? schedule.deadline - Date.now()
      : this.playback.remainingMs(schedule.trackId);
    if (timed && remaining <= 0) {
      this.finish();
      return;
    }
    this.playback.setGain(Math.max(0, Math.min(1, remaining / FADE_MS)));
    const delay =
      remaining <= FADE_MS
        ? timed
          ? Math.min(80, remaining)
          : 80
        : Math.min(remaining - FADE_MS, timed ? 60_000 : 400);
    this.timeout = setTimeout(this.tick, delay);
  };
}

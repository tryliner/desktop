import type { RepeatMode } from "../store/playerStore";

// Radio ("Start radio" on a track) is an endless stream: the queue refills
// from the server before it runs out, so looping it back to the first track
// makes no sense. Repeat-one still works (stay on a track you like).

export const RADIO_CONTEXT_PREFIX = "radio:";
export const WAVE_CONTEXT_PREFIX = "wave:";
export const MY_WAVE_CONTEXT_ID = "wave:my-wave";

export function isWaveContext(context: string | null | undefined): boolean {
  return typeof context === "string" && context.startsWith(WAVE_CONTEXT_PREFIX);
}

export function isRadioContext(context: string | null | undefined): boolean {
  return (
    typeof context === "string" &&
    (context.startsWith(RADIO_CONTEXT_PREFIX) || isWaveContext(context))
  );
}

/** what the repeat button switches to: off -> all -> one -> off, radio skips "all" */
export function nextRepeatMode(
  current: RepeatMode,
  radio: boolean,
): RepeatMode {
  if (radio) return current === "off" ? "one" : "off";
  if (current === "off") return "all";
  if (current === "all") return "one";
  return "off";
}

export const DAILY_MIX_CONTEXT_PREFIX = "playlist:daily-mix-";

export function isDailyMixContext(context: string | null | undefined): boolean {
  return (
    typeof context === "string" &&
    (context.startsWith(DAILY_MIX_CONTEXT_PREFIX) ||
      context.startsWith("playlist:mix-"))
  );
}

/** refill the radio queue once this few tracks (or fewer) are left after the current one */
export const RADIO_REFILL_THRESHOLD = 1;
/** refill My Wave earlier so playback stays uninterrupted even on skips */
export const MY_WAVE_REFILL_THRESHOLD = 3;
export const RADIO_QUEUE_SIZE = 20;
export const RADIO_REFILL_SIZE = 20;

/** how many tracks to ask for: a lone seed fills the queue to 20 in all, later refills add 20 */
export function similarBatchSize(queueLength: number): number {
  return queueLength <= 1 ? RADIO_QUEUE_SIZE - 1 : RADIO_REFILL_SIZE;
}

export function shouldRefillRadio(
  queueLength: number,
  currentIndex: number,
): boolean {
  if (currentIndex < 0) return false;
  return queueLength - 1 - currentIndex <= RADIO_REFILL_THRESHOLD;
}

export function shouldRefillMyWave(
  queueLength: number,
  currentIndex: number,
): boolean {
  if (currentIndex < 0) return false;
  return queueLength - 1 - currentIndex <= MY_WAVE_REFILL_THRESHOLD;
}

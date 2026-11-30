import type { JsonRecord } from "../json";

// youtube music writes counts in english (every request asks hl=en): "1.6B plays",
// "884M views", "735K views", "1,234 plays", "1 play"; the accessibility label spells
// the unit out: "1.6 billion plays"
const COUNT =
  /^([\d][\d,]*(?:\.\d+)?)\s*(k|m|b|thousand|million|billion)?\s+(?:plays?|views?)$/i;

const MULTIPLIERS: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  million: 1e6,
  b: 1e9,
  billion: 1e9,
};

/**
 * The number in a play or view count as youtube music shows it ("1.6B plays" → 1600000000),
 * undefined for any other text. The result is as rounded as the text.
 */
export function parsePlayCount(text: string): number | undefined {
  const match = COUNT.exec(text.trim());
  if (!match) return undefined;
  const value = Number(match[1]!.replace(/,/g, ""));
  if (!Number.isFinite(value)) return undefined;
  const unit = match[2]?.toLowerCase();
  return Math.round(value * (unit ? MULTIPLIERS[unit]! : 1));
}

/** True for a run that is a play or view count, which is never an artist or an album. */
export function isPlayCountText(text: string): boolean {
  return parsePlayCount(text) !== undefined;
}

/** The first play or view count among the runs of a row. */
export function playsFromRuns(runs: JsonRecord[]): number | undefined {
  for (const run of runs) {
    if (typeof run.text !== "string") continue;
    const plays = parsePlayCount(run.text);
    if (plays !== undefined) return plays;
  }
  return undefined;
}

const SLOTS = [
  { x: 249, y: 88 },
  { x: 130, y: 72 },
  { x: 352, y: 66 },
  { x: 185, y: 182 },
  { x: 341, y: 162 },
  { x: 71, y: 162 },
  { x: 445, y: 145 },
] as const;

const JITTER_X = 6;
const JITTER_Y = 8;
const DRIFT_MIN = 2;
const DRIFT_RANGE = 2.5;
const PERIOD_MIN = 3.4;
const PERIOD_RANGE = 2.6;

export const SCATTER_CAPACITY = SLOTS.length;

export interface Spot {
  x: number;
  y: number;
  driftX: number;
  driftY: number;
  period: number;
  phase: number;
}

export function noise(key: string): number {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
  }
  hash = Math.imul(hash ^ (hash >>> 15), 2246822519);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489917);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

function signed(key: string): number {
  return noise(key) * 2 - 1;
}

export function drift(key: string): number {
  const value = signed(key);
  return Math.sign(value) * (DRIFT_MIN + Math.abs(value) * DRIFT_RANGE);
}

export function scatter(ids: string[], seed: number): Map<string, Spot> {
  const order = [...ids]
    .slice(0, SCATTER_CAPACITY)
    .sort((a, b) => noise(`${seed}:order:${a}`) - noise(`${seed}:order:${b}`));
  return new Map(
    order.map((id, index) => {
      const slot = SLOTS[index]!;
      const key = `${seed}:${id}`;
      const period = PERIOD_MIN + noise(`${key}:period`) * PERIOD_RANGE;
      return [
        id,
        {
          x: Math.round(slot.x + signed(`${key}:x`) * JITTER_X),
          y: Math.round(slot.y + signed(`${key}:y`) * JITTER_Y),
          driftX: drift(`${key}:driftX`),
          driftY: drift(`${key}:driftY`),
          period,
          phase: -noise(`${key}:phase`) * period,
        },
      ];
    }),
  );
}

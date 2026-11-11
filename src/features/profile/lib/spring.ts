export interface SpringCurve {
  easing: string;
  duration: number;
}

const cache = new Map<string, SpringCurve>();

export function springCurve(
  stiffness = 210,
  damping = 26,
  mass = 1,
): SpringCurve {
  const id = `${stiffness}:${damping}:${mass}`;
  const known = cache.get(id);
  if (known) return known;
  const step = 1 / 240;
  let position = 0;
  let velocity = 0;
  let time = 0;
  const samples: number[] = [0];
  while (time < 3) {
    const force = -stiffness * (position - 1) - damping * velocity;
    velocity += (force / mass) * step;
    position += velocity * step;
    time += step;
    samples.push(position);
    if (Math.abs(1 - position) < 0.0006 && Math.abs(velocity) < 0.01) break;
  }
  samples.push(1);
  const points = 64;
  const picked = Array.from({ length: points + 1 }, (_, index) => {
    const at = Math.round((index / points) * (samples.length - 1));
    return (samples[at] ?? 1).toFixed(4);
  });
  const curve = {
    easing: `linear(${picked.join(", ")})`,
    duration: Math.round(time * 1000),
  };
  cache.set(id, curve);
  return curve;
}

export function flipTransform(from: DOMRect, to: DOMRect): string {
  const scaleX = from.width / Math.max(1, to.width);
  const scaleY = from.height / Math.max(1, to.height);
  return `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scaleX}, ${scaleY})`;
}

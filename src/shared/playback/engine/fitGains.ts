export function fitGains(
  from: readonly number[],
  gains: readonly number[],
  to: readonly number[],
): number[] {
  if (from.length === to.length && from.every((hz, index) => hz === to[index]))
    return [...gains];
  return to.map((hz) => {
    const above = from.findIndex((known) => known >= hz);
    if (above === 0) return gains[0]!;
    if (above < 0) return gains[gains.length - 1]!;
    const low = from[above - 1]!;
    const part = Math.log(hz / low) / Math.log(from[above]! / low);
    return (
      Math.round(
        (gains[above - 1]! + (gains[above]! - gains[above - 1]!) * part) * 2,
      ) / 2
    );
  });
}

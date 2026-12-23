export function keyed(ids: string[]): string[] {
  const seen = new Map<string, number>();
  return ids.map((id) => {
    const count = seen.get(id) ?? 0;
    seen.set(id, count + 1);
    return `${id}#${count}`;
  });
}

export function mergeQueues(
  base: string[],
  local: string[],
  shared: string[],
): string[] {
  const before = new Set(base);
  const kept = new Set(local);
  const merged = shared.filter((key) => !before.has(key) || kept.has(key));
  const placed = new Set(merged);
  for (const [index, key] of local.entries()) {
    if (before.has(key) || placed.has(key)) continue;
    let at = 0;
    for (let i = index - 1; i >= 0; i--) {
      const found = merged.indexOf(local[i]!);
      if (found >= 0) {
        at = found + 1;
        break;
      }
    }
    merged.splice(at, 0, key);
    placed.add(key);
  }
  return merged;
}

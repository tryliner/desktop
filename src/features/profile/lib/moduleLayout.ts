export type ModuleLayout = string[][];

export const MODULE_COLUMNS = 2;

export function defaultLayout(
  keys: string[],
  columns = MODULE_COLUMNS,
): ModuleLayout {
  return Array.from({ length: columns }, (_, column) =>
    keys.filter((_, index) => index % columns === column),
  );
}

export function reconcileLayout(
  layout: ModuleLayout | undefined,
  keys: string[],
  columns = MODULE_COLUMNS,
): ModuleLayout {
  if (!layout) return defaultLayout(keys, columns);
  const present = new Set(keys);
  const placed = new Set<string>();
  const next = Array.from({ length: columns }, (_, column) =>
    (layout[column] ?? []).filter((key) => {
      if (!present.has(key) || placed.has(key)) return false;
      placed.add(key);
      return true;
    }),
  );
  for (const key of keys) {
    if (placed.has(key)) continue;
    const shortest = next.reduce(
      (best, column, index) =>
        column.length < next[best].length ? index : best,
      0,
    );
    next[shortest].push(key);
  }
  return next;
}

export function sameLayout(a: ModuleLayout, b: ModuleLayout): boolean {
  return (
    a.length === b.length &&
    a.every(
      (column, index) =>
        column.length === b[index].length &&
        column.every((key, row) => key === b[index][row]),
    )
  );
}

function locate(layout: ModuleLayout, key: string): [number, number] | null {
  for (let column = 0; column < layout.length; column++) {
    const row = layout[column].indexOf(key);
    if (row !== -1) return [column, row];
  }
  return null;
}

export function swapModules(
  layout: ModuleLayout,
  a: string,
  b: string,
): ModuleLayout {
  const from = locate(layout, a);
  const to = locate(layout, b);
  if (!from || !to || a === b) return layout;
  const next = layout.map((column) => [...column]);
  next[from[0]][from[1]] = b;
  next[to[0]][to[1]] = a;
  return next;
}

export function moveToColumnEnd(
  layout: ModuleLayout,
  key: string,
  column: number,
): ModuleLayout {
  const from = locate(layout, key);
  if (!from || column >= layout.length) return layout;
  if (from[0] === column && from[1] === layout[column].length - 1) {
    return layout;
  }
  const next = layout.map((keys) => keys.filter((k) => k !== key));
  next[column].push(key);
  return next;
}

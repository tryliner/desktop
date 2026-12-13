type VisibilityListener = (visible: boolean) => void;

let visible = true;
const listeners = new Set<VisibilityListener>();

export function applyWindowVisibility(next: boolean): void {
  if (next === visible) return;
  visible = next;
  for (const listener of listeners) listener(visible);
}

export function isWindowVisible(): boolean {
  return visible;
}

export function onWindowVisibilityChange(
  listener: VisibilityListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

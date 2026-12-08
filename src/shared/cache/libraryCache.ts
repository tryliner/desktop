import { queryClient } from "./queryClient";

export const LIBRARY_QUERY_ROOT = "library";

const listeners = new Set<() => void>();

export function onLibraryChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function refreshLibrary(): void {
  void queryClient.invalidateQueries({ queryKey: [LIBRARY_QUERY_ROOT] });
  for (const listener of listeners) listener();
}

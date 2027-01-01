const MAX_REMEMBERED = 100;
const remembered = new Map<string, Promise<string | undefined>>();

export function clearLocalCovers(): void {
  remembered.clear();
}

export function loadCoverLocally(url: string): Promise<string | undefined> {
  const known = remembered.get(url);
  if (known) return known;
  const bridge =
    typeof window === "undefined"
      ? undefined
      : window.linerElectron?.fetchCover;
  if (!bridge) return Promise.resolve(undefined);
  const loading = bridge(url)
    .catch(() => null)
    .then((data) => {
      if (!data) remembered.delete(url);
      return data ?? undefined;
    });
  remembered.set(url, loading);
  if (remembered.size > MAX_REMEMBERED) {
    remembered.delete(remembered.keys().next().value!);
  }
  return loading;
}

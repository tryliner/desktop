import { useLocalLibraryStore } from "../store/localLibraryStore";

export function useLocalTracks() {
  const tracks = useLocalLibraryStore((state) => state.tracks);
  const loadState = useLocalLibraryStore((state) => state.loadState);
  return {
    tracks,
    isLoading: loadState === "idle" || loadState === "loading",
    isAvailable: loadState !== "unavailable",
  };
}

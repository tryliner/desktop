import { useSavedTracksStore } from "../store/savedTracksStore";

export function useSavedTracks() {
  const tracks = useSavedTracksStore((state) => state.tracks);
  const loadState = useSavedTracksStore((state) => state.loadState);
  return {
    tracks,
    isLoading: loadState === "idle" || loadState === "loading",
    isAvailable: loadState !== "unavailable",
  };
}

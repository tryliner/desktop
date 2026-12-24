import { useEffect, useState } from "react";
import { api, mediaUrl, toMaxQualityAvatarUrl } from "@/shared/api";
import type { SearchArtistItem } from "@/shared/contracts";
import type { WaveArtist } from "../ui/wave/WaveArtistAvatar";

const DEBOUNCE_MS = 250;

interface SearchState {
  query: string;
  results: WaveArtist[];
  failed: boolean;
}

const IDLE: SearchState = { query: "", results: [], failed: false };

function toWaveArtist(item: SearchArtistItem): WaveArtist {
  const cover = item.cover?.url ? mediaUrl(item.cover.url) : "";
  return {
    id: item.id,
    name: item.name,
    imageUrl: cover ? toMaxQualityAvatarUrl(cover) : null,
  };
}

export function useWaveArtistSearch(rawQuery: string) {
  const query = rawQuery.trim();
  const [state, setState] = useState<SearchState>(IDLE);

  useEffect(() => {
    if (!query) {
      setState(IDLE);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      void api
        .search(query, "artist")
        .then((response) => {
          if (!active) return;
          const results = response.items
            .filter((item): item is SearchArtistItem => item.type === "artist")
            .map(toWaveArtist);
          setState({ query, results, failed: false });
        })
        .catch(() => {
          if (active) setState({ query, results: [], failed: true });
        });
    }, DEBOUNCE_MS);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  return {
    searching: query.length > 0,
    loading: query.length > 0 && state.query !== query,
    results: state.results,
    failed: state.failed,
  };
}

import { clientCatalog } from "../clientCatalog";
import { ApiError } from "../apiError";
import { request } from "../http/request";
import { rememberRadioOrigin } from "../radioOrigin";
import { withCatalogTracks } from "../catalogTracks";
import {
  recommendationHistory,
  recommendationHistoryOwner,
} from "../recentRecommendationHistory";
import { log } from "@/shared/utils/logger";
import type {
  AlbumDetails,
  ArtistDetails,
  CatalogPlaylistDetails,
  RadioResponse,
  SearchResponse,
  SearchType,
  TrackDetails,
} from "@/shared/contracts";

export type RadioSource = "liner" | "youtube" | "soundcloud";
export type RadioResult = RadioResponse & { source: RadioSource };

function radioFailure(error: unknown): string {
  if (error instanceof ApiError)
    return `${error.status} ${error.code ?? error.message}`;
  return error instanceof Error ? error.message : String(error);
}

// the catalog is read on the client only; the api has no catalog routes
export const catalogApi = {
  search(q: string, type: SearchType = "all"): Promise<SearchResponse> {
    return clientCatalog.search(q, type);
  },

  getTrack(id: string): Promise<TrackDetails> {
    return clientCatalog.getTrack(id);
  },

  getRadio(
    id: string,
    options?: { history?: string[]; k?: number },
  ): Promise<RadioResult> {
    const history = new Set(options?.history ?? []);
    const recent = recommendationHistory.recent(recommendationHistoryOwner());
    const keep = (response: RadioResponse): RadioResponse => {
      const available = response.items.filter((item) => !history.has(item.id));
      return {
        items: [
          ...available.filter((item) => !recent.has(item.id)),
          ...available.filter((item) => recent.has(item.id)),
        ],
      };
    };
    const startedAt = performance.now();
    const fromFallback = (reason: string): Promise<RadioResult> =>
      clientCatalog
        .getRadio(id, options?.k)
        .then(keep)
        .then((response) => {
          const stationId = crypto.randomUUID();
          const trackIds = response.items.map((item) => item.id);
          const provider: RadioSource = id.startsWith("sc:")
            ? "soundcloud"
            : "youtube";
          rememberRadioOrigin(trackIds, `${provider}:${stationId}`);
          log(
            "yellow",
            "radio source",
            `${provider} fallback for ${id}: ${response.items.length} tracks (liner radio: ${reason})`,
          );
          request({
            method: "POST",
            path: `/v1/me/radio/${encodeURIComponent(id)}/fallbacks`,
            body: JSON.stringify({
              stationId,
              provider,
              reason: reason.slice(0, 200) || "unknown",
              trackIds: trackIds.slice(0, 50),
            }),
            timeoutMs: 8000,
          }).catch((error: unknown) =>
            log(
              "yellow",
              "radio source",
              `could not record the fallback: ${radioFailure(error)}`,
            ),
          );
          return { ...response, source: provider };
        });

    const query = new URLSearchParams({ k: String(options?.k ?? 19) });
    if (history.size > 0) query.set("exclude", [...history].join(","));
    return (
      request({
        method: "GET",
        path: `/v1/me/radio/${encodeURIComponent(id)}?${query.toString()}`,
        timeoutMs: 8000,
      }) as Promise<RadioResponse & { stationId?: string }>
    )
      .then(async (response) => {
        if (response.items.length === 0) return fromFallback("empty answer");
        // the station picks the tracks; what they are comes from the catalogs by id
        const kept = keep(response);
        kept.items = await withCatalogTracks(kept.items);
        if (response.stationId) {
          rememberRadioOrigin(
            kept.items.map((item) => item.id),
            `liner:${response.stationId}`,
          );
        }
        log(
          "green",
          "radio source",
          `liner radio for ${id}: ${kept.items.length} tracks in ${Math.round(performance.now() - startedAt)} ms`,
        );
        return { ...kept, source: "liner" as const };
      })
      .catch((error: unknown) => fromFallback(radioFailure(error)));
  },

  getAlbum(id: string): Promise<AlbumDetails> {
    return clientCatalog.getAlbum(id);
  },

  getArtistImage(id: string): Promise<string | undefined> {
    return clientCatalog.getArtistImage(id);
  },

  getArtist(id: string): Promise<ArtistDetails> {
    return clientCatalog.getArtist(id);
  },

  getPlaylist(id: string): Promise<CatalogPlaylistDetails> {
    return clientCatalog.getPlaylist(id);
  },
};

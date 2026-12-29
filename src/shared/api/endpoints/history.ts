import { call } from "../call";
import { withCatalogTracks } from "../catalogTracks";
import { clientCatalog } from "../clientCatalog";
import { expandDailyMixes } from "../expandDailyMixes";
import {
  recommendationHistory,
  recommendationHistoryOwner,
} from "../recentRecommendationHistory";
import { orderDailyMixes } from "@/shared/utils/recommendationOrder";
import { supplementDailyMixes } from "@/features/discover/lib/extraDailyMixes";
import {
  browseCategoryTracks,
  resilientDiscoverSearch,
} from "@/features/discover/lib/discoverGenerator";
import type {
  DailyMixesResponse,
  MostSavedResponse,
  MostSavedType,
  PlaybackHistoryResponse,
  PopularAlbumsResponse,
  PopularTimeWindow,
  PopularTracksResponse,
  RecordPlaybackEventRequest,
  Track,
} from "@/shared/contracts";

let dailyMixRequest:
  | { owner: string; expires: number; result: Promise<DailyMixesResponse> }
  | undefined;

export const historyApi = {
  async recordPlaybackEvent(
    payload: RecordPlaybackEventRequest,
  ): Promise<void> {
    recommendationHistory.remember(recommendationHistoryOwner(), [
      { id: payload.trackId, time: Date.now() },
    ]);
    await call("POST /v1/me/history", { body: payload });
  },

  getHistory(cursor?: string, limit = 30): Promise<PlaybackHistoryResponse> {
    const owner = recommendationHistoryOwner();
    return call("GET /v1/me/history", { query: { limit, cursor } }).then(
      (page) => {
        if (!cursor && owner === recommendationHistoryOwner()) {
          recommendationHistory.remember(
            owner,
            (page.items ?? []).flatMap((play) =>
              play.track?.id
                ? [{ id: play.track.id, time: Date.parse(play.listenedAt) }]
                : [],
            ),
          );
        }
        return page;
      },
    );
  },

  getPopularTracks(
    window: PopularTimeWindow = "7d",
    limit = 50,
  ): Promise<PopularTracksResponse> {
    return call("GET /v1/charts/tracks", { query: { window, limit } });
  },

  getPopularAlbums(
    window: PopularTimeWindow = "7d",
    limit = 20,
  ): Promise<PopularAlbumsResponse> {
    return call("GET /v1/charts/albums", { query: { window, limit } });
  },

  getMostSaved(
    type: MostSavedType = "all",
    limit = 20,
  ): Promise<MostSavedResponse> {
    return call("GET /v1/charts/saved", { query: { type, limit } });
  },

  // the mixes say which tracks; what they are is read from the catalogs, all mixes in one go,
  // then ordered, expanded to 30 tracks, and supplemented with extra mixes client-side
  getDailyMixes(): Promise<DailyMixesResponse> {
    const owner = recommendationHistoryOwner();
    if (
      owner &&
      dailyMixRequest?.owner === owner &&
      dailyMixRequest.expires > Date.now()
    ) {
      return dailyMixRequest.result;
    }

    const result = (async (): Promise<DailyMixesResponse> => {
      const mixes = await call("GET /v1/me/mixes");
      const hydratedTracks = await withCatalogTracks(
        mixes.items.flatMap((mix) => mix.tracks),
      );
      let at = 0;
      const response: DailyMixesResponse = {
        ...mixes,
        generatedAt: new Date().toISOString(),
        items: mixes.items.map((mix) => {
          const own = hydratedTracks.slice(at, at + mix.tracks.length);
          at += mix.tracks.length;
          return { ...mix, tracks: own, trackCount: own.length };
        }),
      };

      const recent = recommendationHistory.recent(owner);
      const ordered = orderDailyMixes(response, recent);
      if (owner !== recommendationHistoryOwner()) return ordered;

      const expanded = await expandDailyMixes(
        ordered,
        (id, limit, signal) => clientCatalog.getRadio(id, limit, signal),
        recent,
      );
      if (owner !== recommendationHistoryOwner()) return expanded;

      return supplementDailyMixes(
        expanded,
        {
          getRadio: (id, limit, signal) =>
            clientCatalog.getRadio(id, limit, signal),
          searchTracks: async (query, signal) => {
            const lower = query.toLowerCase();
            if (lower.includes("chill")) {
              const browsed = await browseCategoryTracks("chill", 30, signal);
              if (browsed.length >= 8) return browsed;
            } else if (lower.includes("energy") || lower.includes("upbeat")) {
              const browsed = await browseCategoryTracks(
                "energize",
                30,
                signal,
              );
              if (browsed.length >= 8) return browsed;
            }
            const items = await resilientDiscoverSearch(query, "track", signal);
            return items.filter(
              (
                item,
              ): item is Extract<(typeof items)[number], { type: "track" }> =>
                item.type === "track",
            );
          },
          getSeedTracks: async () => {
            const [likes, history, popular] = await Promise.all([
              call("GET /v1/me/likes", { query: { limit: 50 } })
                .then((res) =>
                  (res.items ?? [])
                    .map((item) => item.track)
                    .filter((t): t is Track => Boolean(t?.id)),
                )
                .catch(() => [] as Track[]),
              call("GET /v1/me/history", { query: { limit: 60 } })
                .then((res) =>
                  (res.items ?? [])
                    .map((item) => item.track)
                    .filter((t): t is Track => Boolean(t?.id)),
                )
                .catch(() => [] as Track[]),
              call("GET /v1/charts/tracks", {
                query: { window: "7d", limit: 30 },
              })
                .then((res) =>
                  (res.items ?? [])
                    .map((item) => item.track)
                    .filter((t): t is Track => Boolean(t?.id)),
                )
                .catch(() => [] as Track[]),
            ]);
            return [...likes, ...history, ...popular];
          },
        },
        recent,
      );
    })().catch((error: unknown) => {
      if (dailyMixRequest?.result === result) dailyMixRequest = undefined;
      throw error;
    });

    if (owner) {
      dailyMixRequest = { owner, expires: Date.now() + 600_000, result };
    }
    return result;
  },
};

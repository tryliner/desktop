import { call } from "../call";
import { waveBatchOf } from "../radioOrigin";
import type { ApiResponse } from "@/shared/contracts";

export type HiddenItem = ApiResponse<"POST /v1/me/hidden">;
export type HiddenKind = HiddenItem["kind"];

export const hiddenApi = {
  async listHidden(): Promise<HiddenItem[]> {
    const response = await call("GET /v1/me/hidden");
    return response.items;
  },

  hideFromRecommendations(
    kind: HiddenKind,
    track: {
      id: string;
      title: string;
      artist: string;
      durationMs?: number;
      coverUrl?: string;
    },
  ): Promise<HiddenItem> {
    return call("POST /v1/me/hidden", {
      body: {
        kind,
        trackId: track.id,
        ...(waveBatchOf(track.id)
          ? { waveBatchId: waveBatchOf(track.id) }
          : {}),
        track: {
          id: track.id,
          title: track.title,
          artists: [{ id: null, name: track.artist }],
          durationMs:
            track.durationMs && track.durationMs > 0
              ? Math.round(track.durationMs)
              : null,
          ...(track.coverUrl
            ? { cover: { url: track.coverUrl, width: null, height: null } }
            : {}),
        },
      },
    });
  },

  async unhideFromRecommendations(id: string): Promise<void> {
    await call("DELETE /v1/me/hidden/:hiddenId", { params: { hiddenId: id } });
  },
};

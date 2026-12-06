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
    },
  ): Promise<HiddenItem> {
    return call("POST /v1/me/hidden", {
      body: {
        kind,
        trackId: track.id,
        ...(waveBatchOf(track.id)
          ? { waveBatchId: waveBatchOf(track.id) }
          : {}),
      },
    });
  },

  async unhideFromRecommendations(id: string): Promise<void> {
    await call("DELETE /v1/me/hidden/:hiddenId", { params: { hiddenId: id } });
  },
};

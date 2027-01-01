import { ApiError } from "../apiError";
import { call } from "../call";
import { request } from "../http/request";
import { DEFAULT_TIMEOUT_MS } from "../http/fetchWithTimeout";
import { isLocalTrackId } from "@/shared/media/local";
import type {
  AddItemsResult,
  ApiBody,
  ApiResponse,
  ApiRoute,
  UserPlaylist,
  UserPlaylistDetails,
} from "@/shared/contracts";

export type UserPlaylistRead =
  | { notModified: true }
  | ({ notModified: false; etag?: string } & UserPlaylistDetails);

export interface PublicPlaylistSearchItem {
  playlist: UserPlaylist;
  owner: {
    username: string | null;
    displayName: string | null;
    avatarUrl: string | null;
  };
}

const ADD_ITEMS = "POST /v1/playlists/:playlistId/items" satisfies ApiRoute;
// ids per append of a bulk add: the api reads each from youtube music or soundcloud
const ADD_CHUNK = 500;
const LOOKUP_RETRIES = 2;
const LOOKUP_RETRY_MS = 1_500;

function addItems(
  playlistId: string,
  trackIds: ApiBody<typeof ADD_ITEMS>["trackIds"],
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<AddItemsResult> {
  return call(
    ADD_ITEMS,
    { params: { playlistId }, body: { trackIds } },
    { timeoutMs },
  );
}

async function addWithRetry(
  playlistId: string,
  trackIds: string[],
): Promise<AddItemsResult> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await addItems(playlistId, trackIds, 60_000);
    } catch (error) {
      const unavailable =
        error instanceof ApiError && error.code === "TRACK_LOOKUP_UNAVAILABLE";
      if (!unavailable || attempt >= LOOKUP_RETRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, LOOKUP_RETRY_MS));
    }
  }
}

export const playlistsApi = {
  searchPublicPlaylists(
    q: string,
    limit = 20,
  ): Promise<{ items: PublicPlaylistSearchItem[] }> {
    const params = new URLSearchParams({ q, limit: String(limit) });
    return request({
      method: "GET",
      path: `/v1/playlists?${params.toString()}`,
    }) as Promise<{ items: PublicPlaylistSearchItem[] }>;
  },

  listPlaylists(): Promise<{ items: UserPlaylist[] }> {
    return call("GET /v1/me/playlists");
  },

  async readUserPlaylist(
    id: string,
    options: { limit?: number; etag?: string } = {},
  ): Promise<UserPlaylistRead> {
    let status = 200;
    let etag: string | undefined;
    const body = await call(
      "GET /v1/playlists/:playlistId",
      {
        params: { playlistId: id },
        query: { limit: options.limit || undefined },
      },
      {
        ...(options.etag ? { headers: { "If-None-Match": options.etag } } : {}),
        onResponse: (res) => {
          status = res.status;
          etag = res.headers?.get?.("etag") ?? undefined;
        },
      },
    );
    if (status === 304 && options.etag) return { notModified: true };
    if (!body) throw new ApiError(status, "Missing playlist details.");
    return { notModified: false, etag, ...body };
  },

  createPlaylistCoverUpload(
    id: string,
    body: ApiBody<"POST /v1/playlists/:playlistId/cover/uploads">,
  ): Promise<ApiResponse<"POST /v1/playlists/:playlistId/cover/uploads", 201>> {
    return call("POST /v1/playlists/:playlistId/cover/uploads", {
      params: { playlistId: id },
      body,
    });
  },

  finishPlaylistCover(id: string, uploadId: string): Promise<UserPlaylist> {
    return call("PUT /v1/playlists/:playlistId/cover", {
      params: { playlistId: id },
      body: { uploadId },
    });
  },

  removePlaylistCover(id: string): Promise<UserPlaylist> {
    return call("DELETE /v1/playlists/:playlistId/cover", {
      params: { playlistId: id },
    });
  },

  copyPlaylist(id: string): Promise<UserPlaylist> {
    return call("POST /v1/playlists/:playlistId/copies", {
      params: { playlistId: id },
    });
  },

  createPlaylist(
    input: ApiBody<"POST /v1/me/playlists">,
  ): Promise<UserPlaylist> {
    return call("POST /v1/me/playlists", { body: input });
  },

  updatePlaylist(
    id: string,
    input: ApiBody<"PATCH /v1/playlists/:playlistId">,
  ): Promise<UserPlaylist> {
    return call("PATCH /v1/playlists/:playlistId", {
      params: { playlistId: id },
      body: input,
    });
  },

  // public: anyone signed in can open it and its share link; private: owner only
  setPlaylistVisibility(id: string, isPublic: boolean): Promise<UserPlaylist> {
    return call("PUT /v1/playlists/:playlistId/visibility", {
      params: { playlistId: id },
      body: { public: isPublic },
    });
  },

  async deletePlaylist(id: string): Promise<void> {
    await call("DELETE /v1/playlists/:playlistId", {
      params: { playlistId: id },
    });
  },

  // the api reads the track's metadata by id from youtube music or soundcloud itself
  async addPlaylistTrack(
    playlistId: string,
    trackId: string,
  ): Promise<AddItemsResult> {
    if (isLocalTrackId(trackId))
      throw new Error("Local tracks stay on this device");
    return addItems(playlistId, [trackId]);
  },

  /**
   * Appends many tracks by id in order (the playlist import), 500 per request; a request the api
   * answers 503 (a provider could not say) is sent again up to twice. The counts are summed.
   */
  async addPlaylistTracks(
    playlistId: string,
    trackIds: string[],
  ): Promise<AddItemsResult> {
    let total: AddItemsResult | undefined;
    for (let start = 0; start < trackIds.length; start += ADD_CHUNK) {
      const chunk = trackIds.slice(start, start + ADD_CHUNK);
      const result = await addWithRetry(playlistId, chunk);
      total = total
        ? {
            added: total.added + result.added,
            duplicates: total.duplicates + result.duplicates,
            rejected: total.rejected + result.rejected,
            overLimit: total.overLimit + result.overLimit,
            playlist: result.playlist,
          }
        : result;
    }
    if (!total) throw new Error("No tracks to add");
    return total;
  },
  async removePlaylistItem(playlistId: string, itemId: string): Promise<void> {
    try {
      await call("DELETE /v1/playlists/:playlistId/items/:itemId", {
        params: { playlistId, itemId },
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === "ITEM_NOT_FOUND") return;
      throw err;
    }
  },

  movePlaylistItem(
    playlistId: string,
    itemId: string,
    beforeItemId: string | null,
    revision: number,
  ): Promise<UserPlaylist> {
    return call("POST /v1/playlists/:playlistId/items/:itemId/move", {
      params: { playlistId, itemId },
      body: { beforeItemId, revision },
    });
  },
};

import { useCallback, useState } from "react";
import { api } from "@/shared/api";
import { isPersonalYoutubeSystemPlaylist } from "@/shared/youtube";
import {
  notifyLibraryChanged,
  evictPlaylistFromCache,
  rememberCreatedPlaylist,
} from "./usePlaylists";
import {
  forgetSavedItem,
  rememberSavedItem,
  reloadSavedItems,
  type SavedItemInput,
} from "./useExternalItems";
import { setTrackLiked, toggleTrackLike } from "./useLikedTracks";
import { refreshPlaylistMembership } from "./playlistMembership";
import { removePlaylistItemFromMembership } from "./playlistMembershipState";

type Options = {
  onSuccess?: (...args: any[]) => void;
  onError?: (error: unknown) => void;
  onSettled?: () => void;
};

function useMutation<T, R = unknown>(action: (input: T) => Promise<R>) {
  const [isPending, setIsPending] = useState(false);
  const mutateAsync = useCallback(
    async (input: T): Promise<R> => {
      setIsPending(true);
      try {
        const result = await action(input);
        notifyLibraryChanged();
        return result;
      } finally {
        setIsPending(false);
      }
    },
    [action],
  );
  const mutate = useCallback(
    (input: T, options?: Options) => {
      void mutateAsync(input)
        .then((value) => options?.onSuccess?.(value))
        .catch((error) => options?.onError?.(error))
        .finally(() => options?.onSettled?.());
    },
    [mutateAsync],
  );
  return { mutate, mutateAsync, isPending };
}

export function useAddPlaylistTracks() {
  return useMutation(
    async ({
      playlistId,
      trackId,
    }: {
      playlistId: string;
      trackId: string;
    }) => {
      const result = await api.addPlaylistTrack(playlistId, trackId);
      await refreshPlaylistMembership(playlistId);
      return result;
    },
  );
}

export function useAddPlaylistTrackList() {
  return useMutation(
    async ({
      playlistId,
      trackIds,
    }: {
      playlistId: string;
      trackIds: string[];
    }) => {
      const result = await api.addPlaylistTracks(playlistId, trackIds);
      await refreshPlaylistMembership(playlistId);
      return result;
    },
  );
}

export function useRemovePlaylistTracks() {
  return useMutation(
    async ({ playlistId, itemId }: { playlistId: string; itemId: string }) => {
      await api.removePlaylistItem(playlistId, itemId);
      removePlaylistItemFromMembership(playlistId, itemId);
    },
  );
}

export function useReorderPlaylistTracks() {
  return useMutation(
    ({
      playlistId,
      itemId,
      beforeItemId,
      revision,
    }: {
      playlistId: string;
      itemId: string;
      beforeItemId: string | null;
      revision: number;
    }) => api.movePlaylistItem(playlistId, itemId, beforeItemId, revision),
  );
}

export function useCreatePlaylist() {
  return useMutation(
    async ({ title, description }: { title: string; description?: string }) => {
      const playlist = await api.createPlaylist({ title, description });
      rememberCreatedPlaylist(playlist);
      return playlist;
    },
  );
}

export function useDeletePlaylist() {
  return useMutation(async ({ playlistId }: { playlistId: string }) => {
    evictPlaylistFromCache(playlistId);
    await api.deletePlaylist(playlistId);
  });
}

export type SaveExternalItemInput = SavedItemInput;

export function useSaveExternalItem() {
  return useMutation(async (input: SaveExternalItemInput) => {
    if (input.type !== "artist" && isPersonalYoutubeSystemPlaylist(input.id)) {
      throw new Error("Personal YouTube system playlists cannot be saved.");
    }
    rememberSavedItem(input);
    try {
      return input.type === "artist"
        ? await api.saveCollection("artists", input.id)
        : await api.saveCollection(`${input.type}s`, input.id);
    } catch (error) {
      reloadSavedItems(input.type);
      throw error;
    }
  });
}

type RemoveExternalItemInput = {
  type: "album" | "artist" | "playlist";
  id: string;
  isOwned?: boolean;
};

async function removeExternalItem({
  type,
  id,
  isOwned,
}: RemoveExternalItemInput) {
  if (type === "playlist") {
    evictPlaylistFromCache(id);
    if (isOwned === false) {
      return api.removeCollection("playlists", id);
    }
    try {
      const res = await api.deletePlaylist(id);
      await api.removeCollection("playlists", id).catch(() => {});
      return res;
    } catch (err: unknown) {
      if (isOwned === true) {
        throw err;
      }
      return api.removeCollection("playlists", id);
    }
  }
  return api.removeCollection(`${type}s` as "albums" | "artists", id);
}

export function useRemoveExternalItem() {
  return useMutation(async (input: RemoveExternalItemInput) => {
    forgetSavedItem(input.type, input.id);
    try {
      return await removeExternalItem(input);
    } catch (error) {
      reloadSavedItems(input.type);
      throw error;
    }
  });
}

type TrackMutationInput = string | { trackId: string; [key: string]: unknown };
const trackIdFrom = (input: TrackMutationInput) =>
  typeof input === "string" ? input : input.trackId;

function useTrackLikeMutation(liked: boolean) {
  const mutateAsync = useCallback(
    (input: TrackMutationInput) => setTrackLiked(trackIdFrom(input), liked),
    [liked],
  );
  const mutate = useCallback(
    (input: TrackMutationInput, options?: Options) => {
      void mutateAsync(input)
        .then((value) => options?.onSuccess?.(value))
        .catch((error) => options?.onError?.(error))
        .finally(() => options?.onSettled?.());
    },
    [mutateAsync],
  );
  return { mutate, mutateAsync, isPending: false };
}

export function useLikeTrack() {
  return useTrackLikeMutation(true);
}

export function useUnlikeTrack() {
  return useTrackLikeMutation(false);
}

export function useToggleTrackLike() {
  return useCallback(
    (
      trackId: string,
      options?: {
        onSuccess?: (liked: boolean) => void;
        onError?: (error: unknown) => void;
      },
    ): boolean => {
      const { liked, settled } = toggleTrackLike(trackId);
      settled.then(
        () => options?.onSuccess?.(liked),
        (error) => options?.onError?.(error),
      );
      return liked;
    },
    [],
  );
}

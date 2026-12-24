import type { TrackRef } from "@/shared/realtime/protocol";
import type { Track } from "@/shared/types/track";

const MAX_ARTISTS = 10;

export function trackRefOf(track: Track): TrackRef | null {
  if (
    track.id.startsWith("local:") ||
    !/^[A-Za-z0-9_:.-]{1,128}$/.test(track.id)
  )
    return null;
  const listed = track.artistList?.length
    ? track.artistList
    : [{ id: track.artistId, name: track.artists }];
  const artists = listed
    .filter((artist) => artist.name.trim())
    .slice(0, MAX_ARTISTS)
    .map(({ id, name }) => ({
      ...(id?.trim() ? { id: id.trim().slice(0, 128) } : {}),
      name: name.trim().slice(0, 200),
    }));
  if (artists.length === 0 || !track.title.trim()) return null;
  const durationMs = Math.round(track.durationMs);
  return {
    id: track.id,
    title: track.title.trim().slice(0, 300),
    artists,
    durationMs:
      durationMs >= 1000 && durationMs <= 21_600_000 ? durationMs : null,
    ...(track.coverUrl.startsWith("https://") && track.coverUrl.length <= 2048
      ? { coverUrl: track.coverUrl }
      : {}),
    ...(track.explicit === undefined ? {} : { explicit: track.explicit }),
  };
}

export function trackOfRef(ref: TrackRef): Track {
  return {
    id: ref.id,
    title: ref.title,
    artists: ref.artists.map((artist) => artist.name).join(", "),
    artistId: ref.artists[0]?.id,
    artistList: ref.artists,
    coverUrl: ref.coverUrl ?? "",
    durationMs: ref.durationMs ?? 0,
    playCount: 0,
    ...(ref.explicit === undefined ? {} : { explicit: ref.explicit }),
  };
}

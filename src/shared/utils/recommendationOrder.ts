import type { DailyMixesResponse } from "@/shared/contracts";
import { filterMixTracks } from "./mixTrackFilter";

interface Candidate {
  id: string;
  title: string;
  artists: string | readonly { name: string }[];
  artistList?: readonly { name: string }[];
}

function normalize(value: string) {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

function artist(track: Candidate) {
  return normalize(
    track.artistList?.[0]?.name ||
      (typeof track.artists === "string"
        ? track.artists
        : track.artists?.[0]?.name) ||
      "",
  );
}

function recording(track: Candidate) {
  const name = artist(track);
  const title = normalize(track.title || "")
    .replace(/\s*[[(](?:official (?:music )?video|official audio)[\])]$/i, "")
    .trim();
  return name && title ? JSON.stringify([name, title]) : "";
}

export function freshRecommendations<T extends Candidate>(
  tracks: T[],
  previous: readonly Candidate[] = [],
) {
  const ids = new Set(previous.map((track) => track.id));
  const recordings = new Set(previous.map(recording).filter(Boolean));
  return tracks.filter((track) => {
    const song = recording(track);
    const duplicate = ids.has(track.id) || (song && recordings.has(song));
    ids.add(track.id);
    if (song) recordings.add(song);
    return track.id && !duplicate;
  });
}

export function spaceArtists<T extends Candidate>(
  tracks: T[],
  previous: readonly Candidate[] = [],
  usedOpeners?: ReadonlySet<string>,
) {
  const result: T[] = [];
  const recent = previous.slice(-2).map(artist);
  const pending: { track: T; artist: string; key: string }[] = [];
  let cursor = 0;
  while (result.length < tracks.length) {
    while (cursor < tracks.length && pending.length < 8) {
      const track = tracks[cursor++];
      pending.push({
        track,
        artist: artist(track),
        key: usedOpeners ? recording(track) || track.id : "",
      });
    }
    let best = 0;
    let lowest = Infinity;
    for (const [index, item] of pending.entries()) {
      const repeat = item.artist ? recent.lastIndexOf(item.artist) + 1 : 0;
      const score =
        repeat +
        (result.length < 4 &&
        (usedOpeners?.has(item.key) || usedOpeners?.has(item.track.id))
          ? 3
          : 0);
      if (score < lowest) {
        best = index;
        lowest = score;
      }
      if (score === 0) break;
    }
    const [next] = pending.splice(best, 1);
    result.push(next.track);
    recent.push(next.artist);
    if (recent.length > 2) recent.shift();
  }
  return result;
}

export function orderDailyMixes(
  response: DailyMixesResponse,
  recentIds: ReadonlySet<string> = new Set(),
): DailyMixesResponse {
  const openers = new Set(recentIds);
  const date = response.generatedAt ? Date.parse(response.generatedAt) : NaN;
  const day = Math.floor(
    (Number.isFinite(date) ? date : Date.now()) / 86_400_000,
  );
  const items = response.items.map((mix, index) => {
    const source = filterMixTracks(mix.tracks ?? []);
    const pool = freshRecommendations(source);
    const opening = pool.slice(0, 4);
    if (opening.length) {
      const offset = (day + index) % opening.length;
      pool.splice(
        0,
        opening.length,
        ...opening.slice(offset),
        ...opening.slice(0, offset),
      );
    }
    const tracks = spaceArtists(pool, [], openers);
    for (const track of tracks.slice(0, 4))
      openers.add(recording(track) || track.id);
    return {
      ...mix,
      tracks,
      trackCount:
        Math.max(source.length, mix.trackCount || 0) -
        source.length +
        tracks.length,
    };
  });
  return { ...response, items };
}

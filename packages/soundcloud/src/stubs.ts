import { asArray, asRecord, type JsonRecord } from "./json";
import { rethrowIfAborted } from "./abort";
import type { SoundCloudApi } from "./api";

const STUB_CHUNK_SIZE = 50;

function stubIds(rawTracks: JsonRecord[]): number[] {
  return rawTracks.flatMap((track) =>
    typeof track.id === "number" && typeof track.title !== "string"
      ? [track.id]
      : [],
  );
}

async function fetchChunk(
  api: SoundCloudApi,
  chunkIds: number[],
  hydrated: Map<string, JsonRecord>,
  signal?: AbortSignal,
) {
  const response = await api.request(
    "/tracks",
    { ids: chunkIds.join(",") },
    { signal },
  );
  if (!response.ok) return;
  for (const track of asArray((await response.json()) as unknown).map(
    asRecord,
  )) {
    if (track && typeof track.id === "number")
      hydrated.set(String(track.id), track);
  }
}

/**
 * Long sets list only their first tracks in full and the rest as bare ids: those are read with
 * `/tracks?ids=` (50 per request) and put in place; a chunk that fails keeps its stubs.
 */
export async function hydrateSoundCloudStubs(
  api: SoundCloudApi,
  rawTracks: JsonRecord[],
  signal?: AbortSignal,
): Promise<JsonRecord[]> {
  const ids = stubIds(rawTracks);
  const hydrated = new Map<string, JsonRecord>();
  for (let start = 0; start < ids.length; start += STUB_CHUNK_SIZE) {
    try {
      await fetchChunk(
        api,
        ids.slice(start, start + STUB_CHUNK_SIZE),
        hydrated,
        signal,
      );
    } catch {
      rethrowIfAborted(signal);
    }
  }
  return rawTracks.map((track) =>
    typeof track.id === "number"
      ? (hydrated.get(String(track.id)) ?? track)
      : track,
  );
}

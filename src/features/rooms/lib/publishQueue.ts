import type {
  ClientPayload,
  RoomView,
  TrackRef,
} from "@/shared/realtime/protocol";
import type { RealtimeClient } from "@/shared/realtime/realtimeClient";

type QueuePart = ClientPayload<"room.queue.replace">;

// Leave room for the request envelope, room ID, offsets and counters in a 16 KiB frame.
const TRACK_BYTES = 15 * 1024;
const BURST = 12;

interface FirstTrack {
  positionMs: number;
  playing: boolean;
}

function partsFor(room: RoomView, tracks: TrackRef[], first?: FirstTrack) {
  const playFirst = first !== undefined;
  const parts: QueuePart[] = [];
  const encoder = new TextEncoder();
  let bytes = 0;
  let part: QueuePart | undefined;
  for (const [offset, entry] of tracks.entries()) {
    let track = entry;
    let size = encoder.encode(JSON.stringify(track)).length + 1;
    if (size > TRACK_BYTES) {
      // A pathological escaped cover/artist list must not block an entire room.
      track = {
        ...entry,
        coverUrl: undefined,
        artists: entry.artists.slice(0, 1),
      };
      size = encoder.encode(JSON.stringify(track)).length + 1;
    }
    if (!part || bytes + size > TRACK_BYTES) {
      part = {
        roomId: room.id,
        version: room.version,
        offset,
        total: tracks.length,
        playFirst,
        ...first,
        tracks: [],
      };
      parts.push(part);
      bytes = 0;
    }
    part.tracks.push(track);
    bytes += size;
  }
  if (!parts.length) {
    parts.push({
      roomId: room.id,
      version: room.version,
      offset: 0,
      total: 0,
      playFirst,
      tracks: [],
    });
  }
  return parts;
}

/** The server stages ordered frames per socket; only the last commits a queue. */
export async function publishQueue(
  request: RealtimeClient["request"],
  room: RoomView,
  tracks: TrackRef[],
  first: FirstTrack | undefined,
  active: () => boolean,
): Promise<{ version: number }> {
  const parts = partsFor(room, tracks, first);
  let result = { version: room.version };
  // Stay below the realtime request budget even for artwork-heavy queues.
  for (let offset = 0; offset < parts.length; offset += BURST) {
    if (offset > 0) await new Promise((resolve) => setTimeout(resolve, 800));
    if (!active()) break;
    const responses = await Promise.all(
      parts
        .slice(offset, offset + BURST)
        .map((part) => request("room.queue.replace", part)),
    );
    result = responses[responses.length - 1]!;
  }
  return result;
}

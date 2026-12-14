import { mayControl } from "@/features/rooms";
import type { RoomSpeedPitch, RoomView } from "@/shared/realtime/protocol";
import type { RealtimeClient } from "@/shared/realtime/realtimeClient";
import {
  personalSpeedPitch,
  usePlayerStore,
} from "@/shared/playback/store/playerStore";
import { logger } from "@/shared/utils/logger";

interface Rooms {
  getState(): { room: RoomView | null };
  subscribe(listener: () => void): () => void;
}

const NEUTRAL = { playbackRate: 1, pitchSemitones: 0, isPitchLinked: true };
const EDIT_MS = 120;

const same = (a: RoomSpeedPitch, b: RoomSpeedPitch) =>
  a.playbackRate === b.playbackRate &&
  a.pitchSemitones === b.pitchSemitones &&
  a.isPitchLinked === b.isPitchLinked;

export function bindRoomSpeedPitch(
  rooms: Rooms,
  client: Pick<RealtimeClient, "request">,
  userId: () => string | null,
) {
  let roomId: string | undefined;
  let applying = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const canEdit = (room: RoomView) => {
    const id = userId();
    return !!id && !!room.playback.speedPitch && mayControl(room, id);
  };

  const apply = (room: RoomView | null) => {
    const state = usePlayerStore.getState();
    const locked = room ? !canEdit(room) : null;
    if (room?.id !== roomId || locked !== state.roomSpeedLocked) {
      clearTimeout(timer);
      timer = undefined;
      roomId = room?.id;
    }
    if (timer !== undefined || (!room && state.roomSpeedLocked === null))
      return;
    const value = room
      ? (room.playback.speedPitch ?? NEUTRAL)
      : personalSpeedPitch(state);
    if (state.roomSpeedLocked === locked && same(state, value)) return;
    const { playbackRate, pitchSemitones, isPitchLinked } = value;
    applying = true;
    try {
      usePlayerStore.setState({
        playbackRate,
        pitchSemitones,
        isPitchLinked,
        roomSpeedLocked: locked,
      });
    } finally {
      applying = false;
    }
  };

  const sync = () => apply(rooms.getState().room);
  const publish = () => {
    timer = undefined;
    const room = rooms.getState().room;
    if (!room || room.id !== roomId || !canEdit(room)) return sync();
    const { playbackRate, pitchSemitones, isPitchLinked } =
      usePlayerStore.getState();
    void client
      .request("room.speedPitch", {
        playbackRate,
        pitchSemitones,
        isPitchLinked,
      })
      .catch((error) => {
        if (roomId === room.id) sync();
        logger.warn("rooms", "speed and pitch update failed", error);
      });
  };

  const offRoom = rooms.subscribe(sync);
  const offPlayer = usePlayerStore.subscribe((state, prev) => {
    if (applying || state.roomSpeedLocked !== false || same(state, prev))
      return;
    // Coalesce linked setters but keep publishing during long drags.
    timer ??= setTimeout(publish, EDIT_MS);
  });
  sync();
  return () => {
    offPlayer();
    offRoom();
    apply(null);
  };
}

import {
  mayControl,
  sharedSound,
  sharedSpeed,
  type SharedAudio,
} from "@/features/rooms";
import type { RoomSound, RoomView } from "@/shared/realtime/protocol";
import type { RealtimeClient } from "@/shared/realtime/realtimeClient";
import { EQ_BANDS } from "@/shared/playback/engine/equalizer";
import { fitGains } from "@/shared/playback/engine/fitGains";
import {
  personalSound,
  usePlayerStore,
} from "@/shared/playback/store/playerStore";
import { logger } from "@/shared/utils/logger";

interface Rooms {
  getState(): { room: RoomView | null };
  subscribe(listener: () => void): () => void;
}

type Player = ReturnType<typeof usePlayerStore.getState>;
const EDIT_MS = 120;
const HOLD_MS = 800;

const same = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

const fitted = (sound: RoomSound): RoomSound => ({
  ...sound,
  eq: {
    on: sound.eq.on,
    bands: EQ_BANDS,
    gains: fitGains(sound.eq.bands, sound.eq.gains, EQ_BANDS),
  },
});

function heardIn(room: RoomView, state: Player): SharedAudio {
  const own = {
    ...sharedSpeed(state),
    isReverbEnabled: state.isReverbEnabled,
    reverbLevel: state.reverbLevel,
    isEqEnabled: state.isEqEnabled,
    eqGains: state.eqGains,
  };
  const sound = room.sound && fitted(room.sound);
  return {
    ...own,
    ...room.playback.speedPitch,
    ...(sound && !same(sound, sharedSound(state))
      ? {
          isReverbEnabled: sound.reverb,
          reverbLevel: sound.level,
          isEqEnabled: sound.eq.on,
          eqGains: sound.eq.gains,
        }
      : {}),
  };
}

export function bindRoomSound(
  rooms: Rooms,
  client: Pick<RealtimeClient, "request">,
  userId: () => string | null,
) {
  let roomId: string | undefined;
  let applying = false;
  let heldUntil = 0;
  let editing: ReturnType<typeof setTimeout> | undefined;
  let releasing: ReturnType<typeof setTimeout> | undefined;

  const letGo = () => {
    clearTimeout(editing);
    clearTimeout(releasing);
    editing = undefined;
    releasing = undefined;
    heldUntil = 0;
  };

  const canEdit = (room: RoomView) => {
    const id = userId();
    return !!id && mayControl(room, id);
  };

  const apply = (room: RoomView | null) => {
    const state = usePlayerStore.getState();
    const locked = room ? !canEdit(room) : null;
    if (room?.id !== roomId || locked !== state.roomSpeedLocked) {
      letGo();
      roomId = room?.id;
    }
    if (editing !== undefined || Date.now() < heldUntil) return;
    if (!room && state.roomSpeedLocked === null) return;
    const heard: SharedAudio = room
      ? heardIn(room, state)
      : personalSound(state);
    if (
      state.roomSpeedLocked === locked &&
      same(sharedSpeed(heard), sharedSpeed(state)) &&
      same(sharedSound(heard), sharedSound(state))
    )
      return;
    applying = true;
    try {
      usePlayerStore.setState({
        ...sharedSpeed(heard),
        isReverbEnabled: heard.isReverbEnabled,
        reverbLevel: heard.reverbLevel,
        isEqEnabled: heard.isEqEnabled,
        eqGains: heard.eqGains,
        roomSpeedLocked: locked,
      });
    } finally {
      applying = false;
    }
  };

  const sync = () => apply(rooms.getState().room);

  const publish = () => {
    editing = undefined;
    const room = rooms.getState().room;
    if (!room || room.id !== roomId || !canEdit(room)) {
      letGo();
      return sync();
    }
    const state = usePlayerStore.getState();
    const sent: Promise<unknown>[] = [];
    const speed = sharedSpeed(state);
    const sound = sharedSound(state);
    if (!same(speed, room.playback.speedPitch))
      sent.push(client.request("room.speedPitch", speed));
    if (room.sound && !same(sound, fitted(room.sound)))
      sent.push(client.request("room.sound", sound));
    heldUntil = Date.now() + HOLD_MS;
    clearTimeout(releasing);
    releasing = setTimeout(() => {
      letGo();
      sync();
    }, HOLD_MS);
    void Promise.all(sent).catch((error) => {
      if (roomId === room.id) {
        letGo();
        sync();
      }
      logger.warn("rooms", "sound update failed", error);
    });
  };

  const offRoom = rooms.subscribe(sync);
  const offPlayer = usePlayerStore.subscribe((state, prev) => {
    if (applying || state.roomSpeedLocked !== false) return;
    if (
      same(sharedSpeed(state), sharedSpeed(prev)) &&
      state.isReverbEnabled === prev.isReverbEnabled &&
      state.reverbLevel === prev.reverbLevel &&
      state.isEqEnabled === prev.isEqEnabled &&
      state.eqGains === prev.eqGains
    )
      return;
    editing ??= setTimeout(publish, EDIT_MS);
  });
  sync();
  return () => {
    offPlayer();
    offRoom();
    letGo();
    apply(null);
  };
}

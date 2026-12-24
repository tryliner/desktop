import { isMuted, mayControl } from "@/features/rooms";
import type {
  OwnQueue,
  RoomBridge,
} from "@/shared/playback/engine/playerEngine";
import type { LinkRole } from "@/shared/playback/link/playbackLink";
import type { RoomSeat } from "@/shared/playback/store/playerStoreTypes";
import type { RoomView } from "@/shared/realtime/protocol";

export interface RoomSeatDeps {
  room(): RoomView | null;
  enteredHere(): string | null;
  userId(): string | null;
  role(): LinkRole;
  farPlaying(): boolean;
  playing(): boolean;
  resume(): void;
  moveHere(): void;
  takeQueue(): OwnQueue | null;
  restoreQueue(own: OwnQueue): void;
  stop(): void;
  quietRepeat(): void;
  mute(userId: string, muted: boolean): void;
  show(seat: RoomSeat | null): void;
  tick(): void;
  readOwn(): OwnQueue | null;
  writeOwn(own: OwnQueue | null): void;
}

export interface Seat extends RoomBridge {
  mode(): "away" | "shown" | "live";
  roomChanged(): void;
  roleChanged(): void;
}

export function createRoomSeat(deps: RoomSeatDeps): Seat {
  let roomId: string | null = null;
  let entered: string | null = null;
  let engaged = false;
  let hosted = false;
  let role = deps.role();

  const away = () => deps.role() === "remote";
  const mode = () => (away() ? "away" : engaged ? "live" : "shown");

  const seat = (): RoomSeat | null => {
    const room = deps.room();
    const userId = deps.userId();
    if (!room || !userId) return null;
    return {
      host: room.hostId === userId,
      control: mayControl(room, userId),
      muted: isMuted(room, userId),
      live: mode() !== "shown",
      playing: room.playback.playing,
      name:
        room.members.find((member) => member.userId === room.hostId)
          ?.displayName ?? "",
      others: room.members.length - 1,
    };
  };

  const refresh = () => deps.show(seat());

  const engage = () => {
    engaged = true;
    refresh();
    deps.tick();
  };

  const mute = (muted: boolean) => {
    const userId = deps.userId();
    if (userId) deps.mute(userId, muted);
  };

  const arrive = (room: RoomView) => {
    const here = deps.enteredHere() === room.id;
    hosted = room.hostId === deps.userId();
    if (away()) {
      engaged = false;
      if (here && !deps.farPlaying()) deps.moveHere();
      return;
    }
    engaged = here || deps.playing();
    if (!hosted || !engaged) {
      const own = deps.readOwn() ?? deps.takeQueue();
      if (own) deps.writeOwn(own);
    }
    deps.quietRepeat();
  };

  const depart = () => {
    const own = deps.readOwn();
    const keeps = hosted && engaged;
    engaged = false;
    deps.writeOwn(null);
    if (keeps) return;
    if (own) deps.restoreQueue(own);
    else if (!away()) deps.stop();
  };

  return {
    mode,
    roomChanged() {
      const room = deps.room();
      const next = room?.id ?? null;
      if (next !== roomId) {
        const before = roomId;
        roomId = next;
        if (room) arrive(room);
        else if (before) depart();
      } else if (
        room &&
        !engaged &&
        !away() &&
        deps.enteredHere() === room.id &&
        entered !== room.id
      ) {
        engaged = true;
      }
      entered = deps.enteredHere();
      if (room) hosted = room.hostId === deps.userId();
      refresh();
      deps.tick();
    },
    roleChanged() {
      const next = deps.role();
      if (next === role) return;
      const before = role;
      role = next;
      if (!roomId) return;
      if (next === "remote") engaged = false;
      else if (before === "remote" && next === "output") engaged = true;
      refresh();
    },
    toggle() {
      const now = seat();
      if (!now) return false;
      if (!now.live) {
        engage();
        return true;
      }
      if (now.muted) {
        mute(false);
        return true;
      }
      if (now.control) return false;
      if (deps.playing() || !now.playing) mute(true);
      else deps.resume();
      return true;
    },
    pause() {
      const now = seat();
      if (!now) return false;
      if (!now.live) return true;
      if (now.control) return false;
      if (!now.muted) mute(true);
      return true;
    },
    resume() {
      const now = seat();
      if (!now) return false;
      if (!now.live) {
        engage();
        return true;
      }
      if (now.muted) mute(false);
      if (now.control && !now.muted) return false;
      if (now.playing && !deps.playing()) deps.resume();
      return true;
    },
    silence() {
      const now = seat();
      if (!now) return false;
      if (!now.muted) mute(true);
      return true;
    },
    chosen() {
      const now = seat();
      if (now && !now.live && now.control) engaged = true;
      if (now?.muted) mute(false);
      refresh();
    },
    acted: () => deps.tick(),
  };
}

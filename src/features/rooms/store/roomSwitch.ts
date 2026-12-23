import { create } from "zustand";
import { useRoomsStore } from "./useRoomsStore";

interface RoomSwitch {
  go: (() => void) | null;
}

export const useRoomSwitch = create<RoomSwitch>(() => ({ go: null }));

export function enterOrAsk(
  roomId: string,
  userId: string | null,
  go: () => void,
): void {
  const { room } = useRoomsStore.getState();
  const closesForOthers =
    !!room &&
    room.id !== roomId &&
    room.hostId === userId &&
    room.members.length > 1;
  if (closesForOthers) useRoomSwitch.setState({ go });
  else go();
}

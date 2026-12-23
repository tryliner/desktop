import type { RoomView } from "@/shared/realtime/protocol";

export function mayControl(room: RoomView, userId: string): boolean {
  if (room.hostId === userId) return true;
  const member = room.members.find((entry) => entry.userId === userId);
  if (!member || member.control === "forbidden") return false;
  return (
    member.control === "granted" || room.settings.controlMode === "members"
  );
}

export const isMuted = (room: RoomView, userId: string): boolean =>
  !!room.members.find((entry) => entry.userId === userId)?.muted;

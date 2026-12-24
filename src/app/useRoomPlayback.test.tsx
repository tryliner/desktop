import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { MemberControl, RoomView } from "@/shared/realtime/protocol";
import { useRoomsStore } from "@/features/rooms";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { FullscreenTransportControls } from "@/widgets/fullscreen-player/ui/FullscreenTransportControls";
import { useRoomPlayback } from "./useRoomPlayback";

vi.mock(
  "@/features/player",
  () => import("@/shared/playback/engine/playerEngine"),
);
vi.mock("@/features/rooms", async () => ({
  ...(await import("@/features/rooms/lib/roomSync")),
  ...(await import("@/features/rooms/lib/roomRights")),
  ...(await import("@/features/rooms/lib/roomTrack")),
  useRoomsStore: (await import("zustand")).create(() => ({
    room: null,
    enteredHere: null,
    setMuted: async () => undefined,
  })),
}));
vi.mock("@/shared/api/auth-session", async (original) => ({
  ...(await original<typeof import("@/shared/api/auth-session")>()),
  getAuthSession: () => ({ user: { id: "listener" } }),
}));

function Player() {
  useRoomPlayback();
  return <FullscreenTransportControls />;
}

it("updates transport controls immediately when permissions change, even in an empty room", () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const setRoom = (
    control: MemberControl,
    controlMode: "host" | "members" = "host",
  ) => {
    const room: RoomView = {
      id: "jam",
      hostId: "owner",
      version: 1,
      hostOnline: true,
      createdAt: 1,
      settings: { controlMode, maxMembers: 50 },
      members: [
        {
          userId: "listener",
          displayName: "Guest",
          avatarUrl: null,
          joinedAt: 1,
          online: true,
          control,
          muted: false,
        },
      ],
      current: null,
      invites: [],
      queue: [],
      sound: {
        reverb: false,
        level: 0,
        eq: { on: false, bands: [1], gains: [0] },
      },
      playback: { itemId: null, positionMs: 0, serverTime: 1, playing: false },
    };
    act(() => useRoomsStore.setState({ room }));
  };
  const locked = () =>
    container
      .querySelector('button[aria-label="Next track"]')!
      .matches(":disabled");
  try {
    act(() => root.render(<Player />));
    expect(locked()).toBe(false);
    setRoom("none");
    expect(locked()).toBe(true);
    playerEngine.dispatch({ type: "PAUSE_REQUESTED" });
    expect(playerEngine.getSnapshot().status).toBe("idle");
    setRoom("granted");
    expect(locked()).toBe(false);
    setRoom("none", "members");
    expect(locked()).toBe(false);
    setRoom("forbidden", "members");
    expect(locked()).toBe(true);
    act(() => useRoomsStore.setState({ room: null }));
    expect(locked()).toBe(false);
  } finally {
    act(() => root.unmount());
  }
});

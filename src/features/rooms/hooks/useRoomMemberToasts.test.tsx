// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoomView } from "@/shared/realtime/protocol";
import { useRoomsStore } from "../store/useRoomsStore";
import { useRoomMemberToasts } from "./useRoomMemberToasts";

const toast = vi.hoisted(() => ({ show: vi.fn() }));
const signedIn = vi.hoisted(() => ({ id: "host" }));

vi.mock("@/shared/ui", () => ({
  showToast: toast.show,
  UserAvatar: () => null,
}));

const translate = vi.hoisted(
  () => (key: string, values?: { name?: string }) =>
    `${key}:${values?.name ?? ""}`,
);

vi.mock("@/languages", () => ({
  useTranslation: () => ({ t: translate }),
}));

vi.mock("./useSignedInUserId", () => ({
  useSignedInUserId: () => signedIn.id,
}));

const member = (userId: string) => ({
  userId,
  displayName: userId,
  avatarUrl: null,
  joinedAt: 1,
  online: true,
  muted: false,
  control: "none" as const,
});

const roomWith = (...ids: string[]): RoomView => ({
  id: "r1",
  version: ids.length,
  hostId: "host",
  hostOnline: true,
  createdAt: 1,
  settings: { controlMode: "host", maxMembers: 50 },
  members: ids.map(member),
  invites: [],
  current: null,
  queue: [],
  sound: { reverb: false, level: 0, eq: { on: false, bands: [1], gains: [0] } },
  playback: { itemId: null, positionMs: 0, serverTime: 1, playing: false },
});

function Probe() {
  useRoomMemberToasts();
  return null;
}

let root: Root;

const enter = (room: RoomView) => act(() => useRoomsStore.setState({ room }));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  toast.show.mockClear();
  signedIn.id = "host";
  useRoomsStore.setState({ room: null });
  root = createRoot(document.createElement("div"));
  act(() => root.render(<Probe />));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe("useRoomMemberToasts", () => {
  it("tells the host once about each person who joins", () => {
    enter(roomWith("host"));
    enter(roomWith("host", "alice"));
    enter(roomWith("host", "alice"));

    expect(toast.show.mock.calls.map((call) => call[0])).toEqual([
      "player.room.member_joined:alice",
    ]);
  });

  it("stays quiet about people already there when the room is restored", () => {
    enter(roomWith("host", "alice"));

    expect(toast.show).not.toHaveBeenCalled();
  });

  it("stays quiet for a listener", () => {
    signedIn.id = "alice";
    act(() => root.unmount());
    root = createRoot(document.createElement("div"));
    act(() => root.render(<Probe />));
    enter(roomWith("host", "alice"));
    enter(roomWith("host", "alice", "bob"));

    expect(toast.show).not.toHaveBeenCalled();
  });
});

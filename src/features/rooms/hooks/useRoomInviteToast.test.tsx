// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRoomsStore } from "../store/useRoomsStore";
import { useRoomInviteToast } from "./useRoomInviteToast";

const toast = vi.hoisted(() => ({ show: vi.fn(), dismiss: vi.fn() }));

vi.mock("@/shared/ui", () => ({
  showToast: toast.show,
  dismissToast: toast.dismiss,
  TOAST_PERSISTENT: 999999,
  UserAvatar: () => null,
}));

const translate = vi.hoisted(() => (key: string) => key);

vi.mock("@/languages", () => ({
  useTranslation: () => ({ t: translate }),
}));

const invite = {
  roomId: "room-1",
  expiresAt: 1000,
  host: { userId: "host-1", displayName: "Host", avatarUrl: null },
};

function Probe() {
  useRoomInviteToast();
  return null;
}

let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  toast.show.mockClear();
  toast.dismiss.mockClear();
  useRoomsStore.setState({ invites: [], room: null });
  root = createRoot(document.createElement("div"));
  act(() => root.render(<Probe />));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe("useRoomInviteToast", () => {
  it("announces each invite once, with a join action", () => {
    act(() => useRoomsStore.setState({ invites: [invite] }));
    act(() => useRoomsStore.setState({ invites: [{ ...invite }] }));

    expect(toast.show).toHaveBeenCalledTimes(1);
    expect(toast.show.mock.calls[0]?.[1].action.label).toBe("player.room.join");
  });

  it("announces the same room again when it invites again", () => {
    act(() => useRoomsStore.setState({ invites: [invite] }));
    act(() =>
      useRoomsStore.setState({ invites: [{ ...invite, expiresAt: 2000 }] }),
    );

    expect(toast.show).toHaveBeenCalledTimes(2);
    expect(toast.dismiss).toHaveBeenCalledWith("room-invite:room-1:1000");
  });

  it("takes the toast down once the invite is gone", () => {
    act(() => useRoomsStore.setState({ invites: [invite] }));
    act(() => useRoomsStore.setState({ invites: [] }));

    expect(toast.dismiss).toHaveBeenCalledWith("room-invite:room-1:1000");
  });
});

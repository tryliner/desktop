import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { RoomView } from "@/shared/realtime/protocol";
import type { OwnQueue } from "@/shared/playback/engine/playerEngine";
import type { LinkRole } from "@/shared/playback/link/playbackLink";
import type { RoomSeat } from "@/shared/playback/store/playerStoreTypes";
import { createRoomSeat, type Seat } from "./roomSeat";

vi.mock("@/features/rooms", () => import("@/features/rooms/lib/roomRights"));

const roomOf = (id: string, control: "none" | "granted" = "none") =>
  ({
    id,
    hostId: "host",
    settings: { controlMode: "host", maxMembers: 50 },
    playback: { playing: true },
    members: [{ userId: "me", control, muted: false }],
  }) as unknown as RoomView;

const own = { queue: [], index: 0 } as unknown as OwnQueue;

let state: {
  room: RoomView | null;
  here: string | null;
  me: string;
  role: LinkRole;
  playing: boolean;
  farPlaying: boolean;
  own: OwnQueue | null;
};
let shown: RoomSeat | null;
let deps: {
  resume: Mock<() => void>;
  moveHere: Mock<() => void>;
  restoreQueue: Mock<(own: OwnQueue) => void>;
  stop: Mock<() => void>;
  mute: Mock<(id: string, muted: boolean) => void>;
};
let seat: Seat;

beforeEach(() => {
  state = {
    room: null,
    here: null,
    me: "me",
    role: "free",
    playing: false,
    farPlaying: false,
    own: null,
  };
  shown = null;
  deps = {
    resume: vi.fn(),
    moveHere: vi.fn(),
    restoreQueue: vi.fn(),
    stop: vi.fn(),
    mute: vi.fn((_id: string, muted: boolean) => {
      state.room = {
        ...state.room!,
        members: state.room!.members.map((member) => ({ ...member, muted })),
      };
      seat.roomChanged();
    }),
  };
  seat = createRoomSeat({
    ...deps,
    room: () => state.room,
    enteredHere: () => state.here,
    userId: () => state.me,
    role: () => state.role,
    farPlaying: () => state.farPlaying,
    playing: () => state.playing,
    takeQueue: () => own,
    quietRepeat: () => undefined,
    show: (next) => {
      shown = next;
    },
    tick: () => undefined,
    readOwn: () => state.own,
    writeOwn: (next) => {
      state.own = next;
    },
  });
});

const enter = (room: RoomView | null, here = true) => {
  state.room = room;
  state.here = here ? (room?.id ?? null) : null;
  seat.roomChanged();
};

describe("which device sounds", () => {
  it("sounds where the person joined", () => {
    enter(roomOf("r"));
    expect(seat.mode()).toBe("live");
  });

  it("shows a room joined elsewhere, or found after a restart, without sound", () => {
    enter(roomOf("r"), false);
    expect(seat.mode()).toBe("shown");
    expect(shown?.live).toBe(false);
    expect(seat.toggle()).toBe(true);
    expect(seat.mode()).toBe("live");
  });

  it("sounds after joining again a room it only showed", () => {
    enter(roomOf("r"), false);
    enter(roomOf("r"));
    expect(seat.mode()).toBe("live");
  });

  it("goes on in the speaker that was already playing", () => {
    state.playing = true;
    enter(roomOf("r"), false);
    expect(seat.mode()).toBe("live");
  });

  it("brings the sound here when the other device was silent", () => {
    state.role = "remote";
    seat.roleChanged();
    enter(roomOf("r"));
    expect(deps.moveHere).toHaveBeenCalled();
    state.role = "output";
    seat.roleChanged();
    expect(seat.mode()).toBe("live");
  });

  it("leaves the sound on the other device when it plays", () => {
    state.role = "remote";
    state.farPlaying = true;
    enter(roomOf("r"));
    expect(deps.moveHere).not.toHaveBeenCalled();
    expect(seat.mode()).toBe("away");
  });

  it("gives the room up when the sound moves away", () => {
    enter(roomOf("r"));
    state.role = "remote";
    seat.roleChanged();
    state.role = "free";
    seat.roleChanged();
    expect(seat.mode()).toBe("shown");
  });
});

describe("the play button", () => {
  it("mutes only this person when they just listen", () => {
    enter(roomOf("r"));
    state.playing = true;
    expect(seat.toggle()).toBe(true);
    expect(deps.mute).toHaveBeenLastCalledWith("me", true);
    expect(shown?.muted).toBe(true);
    expect(seat.pause()).toBe(true);
    seat.toggle();
    expect(shown?.muted).toBe(false);
  });

  it("belongs to the player for someone with the controls", () => {
    enter(roomOf("r", "granted"));
    state.playing = true;
    expect(seat.toggle()).toBe(false);
    expect(seat.pause()).toBe(false);
    expect(seat.resume()).toBe(false);
  });

  it("unmutes first for a muted person who got the controls", () => {
    enter(roomOf("r", "granted"));
    state.playing = true;
    seat.silence();
    expect(seat.toggle()).toBe(true);
    expect(shown?.muted).toBe(false);
  });

  it("brings a listener back whose device stopped", () => {
    enter(roomOf("r"));
    expect(seat.toggle()).toBe(true);
    expect(deps.resume).toHaveBeenCalled();
    expect(deps.mute).not.toHaveBeenCalled();
  });

  it("is an ordinary button outside a room", () => {
    expect(seat.toggle()).toBe(false);
    expect(seat.silence()).toBe(false);
  });
});

describe("the own queue", () => {
  it("comes back after leaving", () => {
    enter(roomOf("r"));
    expect(state.own).toBe(own);
    enter(null);
    expect(deps.restoreQueue).toHaveBeenCalledWith(own);
    expect(state.own).toBeNull();
  });

  it("stays playing for the host who closes the room", () => {
    state.me = "host";
    enter(roomOf("r"));
    enter(null);
    expect(deps.restoreQueue).not.toHaveBeenCalled();
    expect(deps.stop).not.toHaveBeenCalled();
  });
});

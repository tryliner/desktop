import { expect, it } from "vitest";
import { playFace } from "./playFace";
import type { RoomSeat } from "./store/playerStoreTypes";

const seat = (patch: Partial<RoomSeat> = {}): RoomSeat => ({
  host: false,
  control: false,
  muted: false,
  live: true,
  playing: true,
  name: "Mira",
  others: 1,
  ...patch,
});

it("is an ordinary button outside a room and with the controls", () => {
  expect(playFace("playing", null)).toBe("pause");
  expect(playFace("paused", null)).toBe("play");
  expect(playFace("playing", seat({ control: true }))).toBe("pause");
});

it("is a mute button for a listener", () => {
  expect(playFace("playing", seat())).toBe("sound");
  expect(playFace("playing", seat({ muted: true }))).toBe("muted");
  expect(playFace("paused", seat({ playing: false }))).toBe("sound");
});

it("offers to play when this device fell silent or is not in yet", () => {
  expect(playFace("error", seat())).toBe("play");
  expect(playFace("paused", seat({ live: false }))).toBe("play");
});

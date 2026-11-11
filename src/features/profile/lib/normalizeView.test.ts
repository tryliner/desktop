import { describe, expect, it } from "vitest";
import type { ProfileView } from "@/shared/contracts";
import { normalizeView } from "./normalizeView";

describe("normalizeView", () => {
  it("fills identity fields an older api leaves out and skips unplaced modules", () => {
    const older = {
      isOwner: true,
      user: {
        id: "u1",
        username: "vlad",
        displayName: "Vlad",
        avatarUrl: null,
        bannerUrl: null,
        avatarFrame: null,
        plus: false,
      },
      modules: [
        { id: "top_tracks", type: "top_tracks", size: "small", data: {} },
        {
          id: "now_playing",
          type: "now_playing",
          x: 0,
          y: 0,
          w: 2,
          h: 2,
          state: "ready",
          data: { source: "realtime", online: true },
        },
      ],
    } as unknown as ProfileView;

    const view = normalizeView(older);
    expect(view.user).toMatchObject({
      bio: null,
      nameFont: null,
      telegramHandle: null,
      discord: null,
      badges: [],
    });
    expect(view.modules.map((module) => module.id)).toEqual(["now_playing"]);
  });
});

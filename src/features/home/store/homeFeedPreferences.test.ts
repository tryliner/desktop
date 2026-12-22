import { beforeEach, describe, expect, it } from "vitest";
import {
  homeSectionIds,
  useHomeFeedPreferences as feed,
} from "./homeFeedPreferences";

describe("Home section preferences", () => {
  beforeEach(() => feed.getState().reset());

  it("keeps pinned sections first and moves within each group", () => {
    const { togglePinned, move, toggleVisible } = feed.getState();
    togglePinned("jumpBackIn");
    togglePinned("mostSaved");
    move("mostSaved", -1);
    move("dailyMixes", -1);
    toggleVisible("mostSaved");
    expect(
      feed
        .getState()
        .sections.map((s) => s.id)
        .slice(0, 3),
    ).toEqual(["mostSaved", "jumpBackIn", "dailyMixes"]);
    expect(feed.getState().sections.filter((s) => s.visible)[0].id).toBe(
      "jumpBackIn",
    );
    togglePinned("mostSaved");
    expect(feed.getState().sections[0].id).toBe("jumpBackIn");
  });

  it("rehydrates saved preferences and adds missing sections once", async () => {
    localStorage.setItem(
      "liner_home_feed",
      JSON.stringify({
        state: {
          sections: [
            { id: "mostSaved", pinned: true, visible: false },
            { id: "obsolete" },
            { id: "mostSaved" },
          ],
        },
        version: 0,
      }),
    );
    await feed.persist.rehydrate();
    const { sections } = feed.getState();
    expect(sections[0]).toEqual({
      id: "mostSaved",
      pinned: true,
      visible: false,
    });
    expect(sections.map((s) => s.id)).toEqual([
      "mostSaved",
      ...homeSectionIds.filter((id) => id !== "mostSaved"),
    ]);
    feed.getState().reset();
    expect(feed.getState().sections.every((s) => s.visible && !s.pinned)).toBe(
      true,
    );
  });
});

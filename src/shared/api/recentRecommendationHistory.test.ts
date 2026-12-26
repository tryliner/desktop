import { expect, it } from "vitest";
import { RecentRecommendationHistory } from "./recentRecommendationHistory";

it("keeps recent listening scoped to one account and ignores expired plays", () => {
  const history = new RecentRecommendationHistory();
  history.remember("a", [
    { id: "recent", time: Date.now() },
    { id: "old", time: Date.now() - 4 * 86400000 },
  ]);
  expect([...history.recent("a")]).toEqual(["recent"]);
  expect(history.recent("b").size).toBe(0);
  history.remember("b", [{ id: "new", time: Date.now() }]);
  expect(history.recent("a").size).toBe(0);
  expect([...history.recent("b")]).toEqual(["new"]);
});

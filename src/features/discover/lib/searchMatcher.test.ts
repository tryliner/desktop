import { describe, expect, it } from "vitest";
import { matchDiscoverForQuery } from "./searchMatcher";

describe("matchDiscoverForQuery", () => {
  it("matches regional Top 50 chart queries including Poland and USA", () => {
    const poland = matchDiscoverForQuery("top 50 poland");
    expect(poland.cards[0]?.id).toBe("discover:chart:PL");
    expect(poland.cards[0]?.title).toBe("Top 50 — Poland");

    const usa = matchDiscoverForQuery("top 50 usa");
    expect(usa.cards[0]?.id).toBe("discover:chart:US");
    expect(usa.cards[0]?.title).toBe("Top 50 — USA");

    const polishAlias = matchDiscoverForQuery("top 50 polska");
    expect(polishAlias.cards[0]?.id).toBe("discover:chart:PL");

    const japan = matchDiscoverForQuery("top 50 japan");
    expect(japan.cards[0]?.id).toBe("discover:chart:JP");
  });

  it("returns multiple featured charts for generic chart queries", () => {
    const res = matchDiscoverForQuery("top 50", "pl");
    expect(res.cards.length).toBeGreaterThanOrEqual(2);
    expect(res.cards.map((c) => c.id)).toContain("discover:chart:ZZ");
    expect(res.cards.map((c) => c.id)).toContain("discover:chart:PL");
  });

  it("matches curated mood and genre playlists directly", () => {
    const chill = matchDiscoverForQuery("chill", "en", "seed1");
    expect(chill.cards[0]?.kind).toBe("mood");
    expect(chill.cards[0]?.slug).toBe("chill");

    const phonk = matchDiscoverForQuery("phonk", "en", "seed1");
    expect(phonk.cards[0]?.kind).toBe("genre");
    expect(phonk.cards[0]?.slug).toBe("phonk");

    const polishRap = matchDiscoverForQuery("polski rap", "pl", "seed1");
    expect(polishRap.cards[0]?.slug).toBe("polish-rap");
  });

  it("builds an instant random mix card for compound mood or vibe searches", () => {
    const sadNight = matchDiscoverForQuery("sad late night", "en", "s42");
    expect(sadNight.cards[0]?.kind).toBe("custom");
    expect(sadNight.cards[0]?.title).toBe("Sad Late Night Mix");
    expect(sadNight.cards[0]?.canRegenerate).toBe(true);

    const rainyJazz = matchDiscoverForQuery("rainy jazz", "en", "s99");
    expect(rainyJazz.cards[0]?.kind).toBe("custom");
    expect(rainyJazz.cards[0]?.title).toBe("Rainy Jazz Mix");
  });

  it("does not falsely match 2-letter country codes on non-chart queries", () => {
    const res = matchDiscoverForQuery("in the end");
    expect(res.cards.some((card) => card.kind === "chart")).toBe(false);
    expect(res.customMix?.title).toBe("In The End Mix");
  });
});

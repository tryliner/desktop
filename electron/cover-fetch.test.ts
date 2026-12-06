import { describe, expect, it, vi } from "vitest";
import { fetchCoverData, isCoverUrl } from "./cover-fetch";

const COVER = "https://i1.sndcdn.com/artworks-abc-t500x500.jpg";

const reply = (type: string, body = "pixels", status = 200) =>
  vi.fn(
    async () =>
      new Response(body, { status, headers: { "content-type": type } }),
  );

describe("loading a cover on this computer", () => {
  it("only reaches the artwork hosts over https", () => {
    expect(isCoverUrl(COVER)).toBe(true);
    expect(isCoverUrl("https://lh3.googleusercontent.com/a=w512")).toBe(true);
    for (const url of [
      "http://i1.sndcdn.com/a.jpg",
      "https://sndcdn.com.evil.test/a.jpg",
      "https://evilsndcdn.com/a.jpg",
      "https://127.0.0.1/a.jpg",
      "https://user@i1.sndcdn.com/a.jpg",
      "https://i1.sndcdn.com:8443/a.jpg",
      "file:///c:/secret.png",
    ]) {
      expect(isCoverUrl(url)).toBe(false);
    }
  });

  it("hands the picture back as data", async () => {
    await expect(fetchCoverData(COVER, reply("image/jpeg"))).resolves.toBe(
      `data:image/jpeg;base64,${Buffer.from("pixels").toString("base64")}`,
    );
  });

  it("refuses other hosts, error pages, other content and huge files", async () => {
    const untouched = reply("image/jpeg");
    await expect(
      fetchCoverData("https://example.test/a.jpg", untouched),
    ).resolves.toBeNull();
    expect(untouched).not.toHaveBeenCalled();
    await expect(
      fetchCoverData(COVER, reply("image/jpeg", "no", 429)),
    ).resolves.toBeNull();
    await expect(fetchCoverData(COVER, reply("text/html"))).resolves.toBeNull();
    await expect(
      fetchCoverData(COVER, reply("image/svg+xml")),
    ).resolves.toBeNull();
    await expect(
      fetchCoverData(
        COVER,
        reply("image/png", "x".repeat(5 * 1024 * 1024 + 1)),
      ),
    ).resolves.toBeNull();
  });
});

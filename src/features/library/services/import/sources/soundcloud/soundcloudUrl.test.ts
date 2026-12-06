import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveSoundCloudUrl } from "./soundcloudUrl";

afterEach(() => vi.unstubAllGlobals());

describe("resolveSoundCloudUrl", () => {
  it("sends mobile and www hosts to soundcloud.com, which is the only host the api resolves", async () => {
    for (const host of [
      "m.soundcloud.com",
      "www.soundcloud.com",
      "mobi.soundcloud.com",
    ]) {
      expect(
        await resolveSoundCloudUrl(
          `https://${host}/lildurk/sets/the-voice?si=abc&utm_source=clipboard`,
        ),
      ).toBe("https://soundcloud.com/lildurk/sets/the-voice");
    }
  });

  it("keeps a plain album link and drops tracking params", async () => {
    expect(
      await resolveSoundCloudUrl(
        "soundcloud.com/lildurk/sets/the-voice/?utm_medium=text",
      ),
    ).toBe("https://soundcloud.com/lildurk/sets/the-voice/");
  });

  it("follows a short link and cleans the mobile page it lands on", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      url: "https://m.soundcloud.com/lildurk/sets/the-voice?utm_source=mobi",
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await resolveSoundCloudUrl("https://on.soundcloud.com/AbCd1")).toBe(
      "https://soundcloud.com/lildurk/sets/the-voice",
    );
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("does not fetch when the link is already a soundcloud.com page", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await resolveSoundCloudUrl(
      "https://m.soundcloud.com/lildurk/sets/the-voice",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

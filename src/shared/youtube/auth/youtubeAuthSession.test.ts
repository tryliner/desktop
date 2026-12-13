import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { YoutubeAuthTokens } from "./tvTokens";

const STORAGE_KEY = "liner_youtube_tv_session";

const tokens = (refreshToken: string): YoutubeAuthTokens => ({
  accessToken: `access_${refreshToken}`,
  refreshToken,
  tokenType: "Bearer",
  expiresAt: Date.now() + 3_600_000,
});

async function loadModule() {
  vi.resetModules();
  return import("./youtubeAuthSession");
}

describe("youtube auth session", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("keeps a shared refresh alive when the caller that started it aborts", async () => {
    vi.doMock("./tvOauthClient", () => ({
      getTvOauthClient: async () => ({
        clientId: "id",
        clientSecret: "secret",
      }),
    }));
    let finishRefresh = (_response: Response) => {};
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((resolve, reject) => {
            init?.signal?.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError")),
            );
            finishRefresh = resolve;
          }),
      ),
    );
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...tokens("rt_shared"), expiresAt: 0 }),
    );
    const auth = await loadModule();
    const first = new AbortController();
    const firstAuthorization = auth.getYoutubeAuthorization(first.signal);
    const secondAuthorization = auth.getYoutubeAuthorization();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    first.abort();
    await expect(firstAuthorization).rejects.toThrow();
    finishRefresh(Response.json({ access_token: "fresh", expires_in: 3600 }));
    await expect(secondAuthorization).resolves.toBe("Bearer fresh");
    expect(localStorage.getItem(STORAGE_KEY)).toContain(
      '"accessToken":"fresh"',
    );
    vi.doUnmock("./tvOauthClient");
  });

  it("keeps the tokens in localStorage", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens("rt_web")));
    const auth = await loadModule();
    expect(auth.getYoutubeAuthTokens()?.refreshToken).toBe("rt_web");
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });
});

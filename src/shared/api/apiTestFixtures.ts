import { afterEach, beforeEach, vi } from "vitest";

const session = { accessToken: "token", refreshToken: "refresh" };
const refreshAuthSession = vi.fn(async () => null as unknown);
const setAuthSession = vi.fn();

vi.mock("./auth-session", () => ({
  getAuthSession: () => session,
  getSessionExpiryMs: () => Date.now() + 60_000,
  getValidAccessToken: async () => session.accessToken,
  refreshAuthSession: () => refreshAuthSession(),
  setAuthSession: (next: unknown) => setAuthSession(next),
}));
vi.mock("./baseUrl", () => ({ getApiBaseUrl: () => "https://api.test" }));
vi.mock("@/shared/ui/Toast", () => ({ showToast: () => undefined }));

const track = {
  id: "dQw4w9WgXcQ",
  title: "Song",
  artists: [{ id: null, name: "Artist" }],
  durationMs: 0,
};

const playlist = {
  id: "7a1f0e7e-3b7c-4c55-9a43-1f1c4ab8e0de",
  ownerId: "7a1f0e7e-3b7c-4c55-9a43-1f1c4ab8e0df",
  title: "Mine",
  description: null,
  isPublic: false,
  revision: 2,
  trackCount: 1,
  durationMs: 0,
  coverUrls: [],
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-02T00:00:00.000Z",
};

const fetchMock = vi.fn();

function reply(status: number, body?: unknown, headers?: HeadersInit) {
  fetchMock.mockImplementationOnce(
    async () =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers,
      }),
  );
}

function sent(call = 0): {
  url: string;
  method?: string;
  body: unknown;
  authorization?: string;
} {
  const [url, init] = fetchMock.mock.calls[call] as [string, RequestInit];
  return {
    url,
    method: init.method,
    body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
    authorization: (init.headers as Record<string, string>)?.Authorization,
  };
}

const originalFetch = globalThis.fetch;
beforeEach(() => {
  fetchMock.mockReset();
  refreshAuthSession.mockReset();
  setAuthSession.mockReset();
  refreshAuthSession.mockResolvedValue(null);
  session.accessToken = "token";
  globalThis.fetch = fetchMock as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = originalFetch;
});

export {
  track,
  playlist,
  fetchMock,
  reply,
  sent,
  session,
  refreshAuthSession,
  setAuthSession,
};

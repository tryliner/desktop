import { describe, expect, it } from "vitest";
import {
  playlist,
  reply,
  sent,
  session,
  refreshAuthSession,
  setAuthSession,
} from "./apiTestFixtures";
import { api, ApiError } from "./api";

describe("playlist session", () => {
  it("refreshes and retries a playlist read answered 401 for a stale token", async () => {
    refreshAuthSession.mockImplementation(async () => {
      session.accessToken = "fresh";
      return { accessToken: "fresh" };
    });
    reply(401, {
      statusCode: 401,
      error: "Unauthorized",
      code: "UNAUTHORIZED",
      message: "Unauthorized.",
    });
    reply(200, {
      playlist,
      owner: {
        username: "me",
        displayName: null,
        avatarUrl: null,
      },
      items: [],
      nextCursor: null,
    });
    const shared = await api.readUserPlaylist(playlist.id);
    expect(shared).toMatchObject({ playlist: { id: playlist.id } });
    expect(refreshAuthSession).toHaveBeenCalledTimes(1);
    expect(sent(0).authorization).toBe("Bearer token");
    expect(sent(1)).toMatchObject({
      url: `https://api.test/v1/playlists/${playlist.id}`,
      authorization: "Bearer fresh",
    });
  });

  it("signs out when a fresh token is still answered 401 for a dead session", async () => {
    session.accessToken = "token";
    refreshAuthSession.mockImplementation(async () => {
      session.accessToken = "fresh";
      return { accessToken: "fresh" };
    });
    const dead = {
      statusCode: 401,
      error: "Unauthorized",
      code: "INVALID_TOKEN",
      message: "Invalid or expired access token",
    };
    reply(401, dead);
    reply(401, dead);
    await expect(api.readUserPlaylist(playlist.id)).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(setAuthSession).toHaveBeenCalledWith(null);
  });

  it("keeps the session when a 401 is not about the session", async () => {
    session.accessToken = "token";
    refreshAuthSession.mockImplementation(async () => {
      session.accessToken = "fresh";
      return { accessToken: "fresh" };
    });
    const other = {
      statusCode: 401,
      error: "Unauthorized",
      code: "INVALID_SIGNATURE",
      message: "The request signature is not valid.",
    };
    reply(401, other);
    reply(401, other);
    await expect(api.readUserPlaylist(playlist.id)).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(setAuthSession).not.toHaveBeenCalled();
  });
});

import { describe, expect, it, vi } from "vitest";
import {
  onOpenOwnProfileRequest,
  onOpenProfileRequest,
  requestOpenOwnProfile,
  requestOpenProfile,
} from "./openProfile";
import { onOpenSharedRequest, requestOpenShared } from "./openShared";

describe("open requests", () => {
  it("hands a profile request to every listener until it unsubscribes", () => {
    const handler = vi.fn();
    const stop = onOpenProfileRequest(handler);
    requestOpenProfile("someone");
    requestOpenProfile("");
    stop();
    requestOpenProfile("later");
    expect(handler.mock.calls).toEqual([["someone"]]);
  });

  it("hands own profile and shared requests to their listeners", () => {
    const own = vi.fn();
    const shared = vi.fn();
    const stopOwn = onOpenOwnProfileRequest(own);
    const stopShared = onOpenSharedRequest(shared);
    requestOpenOwnProfile();
    requestOpenShared({ type: "track", id: "t1" });
    stopOwn();
    stopShared();
    requestOpenOwnProfile();
    expect(own).toHaveBeenCalledTimes(1);
    expect(shared).toHaveBeenCalledWith({ type: "track", id: "t1" });
  });
});

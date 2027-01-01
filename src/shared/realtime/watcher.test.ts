import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Watcher } from "./watcher";

const stamp = { epoch: "a", version: 1 };

function setup() {
  const request = vi.fn(async (_type: string, _payload: unknown) => stamp);
  const client = { request, on: () => () => {}, onOpen: () => () => {} };
  return { request, watcher: new Watcher(client as never, () => 0) };
}

const refusal = (code: string) => Object.assign(new Error(code), { code });

describe("Watcher", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("subscribes again after a passing failure and reloads what it missed", async () => {
    const { request, watcher } = setup();
    const changed = vi.fn();
    request.mockRejectedValueOnce(refusal("timeout"));
    watcher.watch("profile", "p", changed);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(request).toHaveBeenCalledTimes(2);
    expect(changed).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("does not ask again for something that is gone or no longer watched", async () => {
    const { request, watcher } = setup();
    request.mockRejectedValueOnce(refusal("not_found"));
    watcher.watch("profile", "gone", () => {});
    await vi.advanceTimersByTimeAsync(600_000);
    expect(request).toHaveBeenCalledTimes(1);

    request.mockRejectedValueOnce(refusal("timeout"));
    const stop = watcher.watch("profile", "left", () => {});
    await vi.advanceTimersByTimeAsync(0);
    stop();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(request.mock.calls.map(([type]) => type)).toEqual([
      "watch.add",
      "watch.add",
      "watch.remove",
    ]);
  });
});

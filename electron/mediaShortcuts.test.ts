import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({
  globalShortcut: { register: vi.fn(() => true), unregister: vi.fn() },
}));

const { globalShortcut } = await import("electron");
const {
  MEDIA_SHORTCUT_ACTIONS,
  MediaShortcuts,
  createHeldKeyFilter,
  mediaActionFromCompositor,
  sanitizeMediaBindings,
} = await import("./mediaShortcuts");

describe("media shortcuts", () => {
  it("keeps only known, non-empty bindings", () => {
    expect(
      sanitizeMediaBindings(
        {
          playPause: " ctrl+alt+p ",
          nextTrack: "",
          bogus: "Alt+B",
          volumeUp: 3,
        },
        (raw) => raw.toUpperCase(),
      ),
    ).toEqual({ playPause: "CTRL+ALT+P" });
    expect(sanitizeMediaBindings(null, (raw) => raw)).toEqual({});
  });

  it("maps compositor ids back to actions", () => {
    expect(mediaActionFromCompositor("media-nextTrack")).toBe("nextTrack");
    expect(mediaActionFromCompositor("media-bogus")).toBeNull();
    expect(mediaActionFromCompositor("toggle-overlay")).toBeNull();
  });

  it("registers bound actions and swaps them on rebind", () => {
    const onAction = vi.fn();
    const shortcuts = new MediaShortcuts(() => null, onAction);
    shortcuts.setBindings({ playPause: "Control+Alt+P" });
    shortcuts.register();
    expect(globalShortcut.register).toHaveBeenCalledWith(
      "Control+Alt+P",
      expect.any(Function),
    );

    const trigger = vi.mocked(globalShortcut.register).mock.calls[0][1];
    trigger();
    expect(onAction).toHaveBeenCalledWith("playPause");

    shortcuts.setBindings({ playPause: "Control+Alt+K" });
    shortcuts.register();
    expect(globalShortcut.unregister).toHaveBeenCalledWith("Control+Alt+P");
    expect(globalShortcut.register).toHaveBeenLastCalledWith(
      "Control+Alt+K",
      expect.any(Function),
    );
    expect(shortcuts.matches({ playPause: "Control+Alt+K" })).toBe(true);
    expect(shortcuts.matches({})).toBe(false);
  });

  it("reports which binds the os accepted, refused or rejected", () => {
    const onStatus = vi.fn();
    const shortcuts = new MediaShortcuts(() => null, vi.fn(), onStatus);
    vi.mocked(globalShortcut.register)
      .mockReturnValueOnce(true)
      .mockReturnValueOnce(false)
      .mockImplementationOnce(() => {
        throw new Error("bad accelerator");
      });
    shortcuts.setBindings({
      playPause: "Control+Alt+P",
      nextTrack: "Control+Shift+Up",
      prevTrack: "Control+Shift+???",
    });
    shortcuts.register();

    expect(onStatus).toHaveBeenCalledWith("playPause", "ok");
    expect(onStatus).toHaveBeenCalledWith("nextTrack", "taken");
    expect(onStatus).toHaveBeenCalledWith("prevTrack", "invalid");
    expect(onStatus).toHaveBeenCalledWith("volumeUp", null);
  });

  it("falls back to globalShortcut and reports it when the compositor refuses", async () => {
    const onStatus = vi.fn();
    const bindShortcut = vi
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const compositor = {
      bindShortcut,
      unbindShortcut: vi.fn().mockResolvedValue(undefined),
    } as never;
    vi.mocked(globalShortcut.register).mockReturnValueOnce(false);
    const shortcuts = new MediaShortcuts(() => compositor, vi.fn(), onStatus);
    shortcuts.setBindings({
      playPause: "Control+Alt+P",
      nextTrack: "Control+Shift+Up",
    });
    shortcuts.register();
    await vi.waitFor(() =>
      expect(onStatus).toHaveBeenCalledTimes(MEDIA_SHORTCUT_ACTIONS.length),
    );

    expect(onStatus).toHaveBeenCalledWith("playPause", "ok");
    expect(onStatus).toHaveBeenCalledWith("nextTrack", "taken");
  });

  it("sanitizes, maps, and triggers toggleOverlayClickThrough", () => {
    expect(
      sanitizeMediaBindings(
        { toggleOverlayClickThrough: " alt+shift+c " },
        (raw) => raw.toUpperCase(),
      ),
    ).toEqual({ toggleOverlayClickThrough: "ALT+SHIFT+C" });
    expect(mediaActionFromCompositor("media-toggleOverlayClickThrough")).toBe(
      "toggleOverlayClickThrough",
    );

    const onAction = vi.fn();
    const shortcuts = new MediaShortcuts(() => null, onAction);
    shortcuts.setBindings({ toggleOverlayClickThrough: "Alt+Shift+C" });
    shortcuts.register();
    const call = vi
      .mocked(globalShortcut.register)
      .mock.calls.find(([acc]) => acc === "Alt+Shift+C");
    expect(call).toBeDefined();
    call![1]();
    expect(onAction).toHaveBeenCalledWith("toggleOverlayClickThrough");
  });
});

describe("held key filter", () => {
  function setup() {
    const fired: Array<[string, number]> = [];
    let clock = 0;
    let queue: Array<{ at: number; run: () => void; id: number }> = [];
    let ids = 0;
    const timers = {
      set: (run: () => void, ms: number) => {
        ids += 1;
        queue.push({ at: clock + ms, run, id: ids });
        return ids;
      },
      clear: (handle: unknown) => {
        queue = queue.filter((entry) => entry.id !== handle);
      },
    };
    const filter = createHeldKeyFilter(
      (key) => fired.push([key, clock]),
      timers,
    );
    const at = (time: number, key = "volumeUp") => {
      advance(time);
      filter(key, time);
    };
    const advance = (time: number) => {
      for (;;) {
        const due = queue
          .filter((entry) => entry.at <= time)
          .sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        queue = queue.filter((entry) => entry !== due);
        clock = due.at;
        due.run();
      }
      clock = time;
    };
    return { fired, at, advance };
  }

  it("steps on every tap at any pace while the modifiers stay held", () => {
    const { fired, at, advance } = setup();
    for (const time of [0, 180, 420, 950, 1500, 1720]) at(time);
    advance(5000);
    expect(fired.map(([, time]) => time)).toEqual([
      0, 280, 520, 1050, 1600, 1820,
    ]);
  });

  it("gives one step for a held key, whatever the os repeat delay", () => {
    for (const delay of [250, 500, 1000]) {
      const { fired, at, advance } = setup();
      at(0);
      for (let time = delay; time < delay + 600; time += 33) at(time);
      advance(5000);
      expect(fired).toEqual([["volumeUp", 0]]);
    }
  });

  it("steps again on a tap after a hold", () => {
    const { fired, at, advance } = setup();
    at(0);
    for (let time = 500; time < 900; time += 33) at(time);
    at(1100);
    advance(5000);
    expect(fired.map(([, time]) => time)).toEqual([0, 1200]);
  });

  it("keeps volume up and down apart", () => {
    const { fired, at, advance } = setup();
    at(0, "volumeUp");
    at(20, "volumeDown");
    advance(5000);
    expect(fired.map(([key]) => key)).toEqual(["volumeUp", "volumeDown"]);
  });
});

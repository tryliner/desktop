// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { LiveLayer } from "./liveLayer";

function mockContext() {
  return {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
}

describe("LiveLayer", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the active karaoke line without toggling display:none and recovers after hide()", () => {
    const ctx = mockContext();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx);
    const canvas = document.createElement("canvas");
    const layer = new LiveLayer(canvas);

    expect(canvas.style.visibility).toBe("hidden");
    expect(canvas.style.display).not.toBe("none");

    const bitmap = document.createElement("canvas");
    bitmap.width = 400;
    bitmap.height = 96;

    layer.draw([{ bitmap, top: 120, height: 48 }], 400, 1);
    expect(canvas.style.visibility).toBe("visible");
    expect(canvas.style.display).not.toBe("none");
    expect(ctx.drawImage).toHaveBeenCalledTimes(1);

    layer.hide();
    expect(canvas.style.visibility).toBe("hidden");
    expect(canvas.style.display).not.toBe("none");
    expect(ctx.clearRect).toHaveBeenCalled();

    layer.draw([{ bitmap, top: 180, height: 48 }], 400, 1);
    expect(canvas.style.visibility).toBe("visible");
    expect(canvas.style.display).not.toBe("none");
    expect(ctx.drawImage).toHaveBeenCalledTimes(2);
  });
});

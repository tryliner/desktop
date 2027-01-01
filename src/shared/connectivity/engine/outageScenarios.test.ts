// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NetProbeResult } from "../../../../electron/netprobe/types";

const showToast = vi.fn();

vi.mock("@/shared/ui/Toast", () => ({ showToast }));
vi.mock("@/languages", () => ({
  getStoredLocale: () => "en",
  createTranslatorSync: () => (key: string) => key,
}));

function installProbe(result: NetProbeResult) {
  const probeNetwork = vi.fn(async () => result);
  Object.assign(window, { linerElectron: { probeNetwork } });
  return probeNetwork;
}

async function boot(probeResult: NetProbeResult) {
  vi.resetModules();
  const probeNetwork = installProbe(probeResult);
  const statusStore = await import("../store/connectionStatusStore");
  const connectivity = await import("../store/connectivityStore");
  const controller = await import("./connectionController");
  controller.initConnectivity();
  return { probeNetwork, statusStore, connectivity, controller };
}

describe("connectivity scenarios", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    showToast.mockReset();
    Object.defineProperty(navigator, "onLine", {
      value: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (window as { linerElectron?: unknown }).linerElectron;
  });

  it("Scenario 1: opens ISP-blocked modal once when Cloudflare/API and YouTube are reset", async () => {
    const { statusStore } = await boot({
      internet: true,
      cloudflare: false,
      api: { ok: false, failure: "reset" },
      youtube: false,
      youtubeFailure: "reset",
      country: null,
      remoteStatus: { status: "operational" },
    });

    await vi.advanceTimersByTimeAsync(8_500 + 7_500);
    expect(statusStore.useConnectionStatusStore.getState().activeIssue).toBe(
      "isp_blocked_all",
    );
    expect(statusStore.useConnectionStatusStore.getState().modalOpen).toBe(
      true,
    );

    // closing the modal keeps activeIssue set so sidebar badge stays and toasts stay muted
    statusStore.useConnectionStatusStore.getState().closeModal();
    expect(statusStore.useConnectionStatusStore.getState().modalOpen).toBe(
      false,
    );
    expect(statusStore.useConnectionStatusStore.getState().activeIssue).toBe(
      "isp_blocked_all",
    );
    expect(statusStore.connectionToastsMuted()).toBe(true);
  });

  it("Scenario 2: opens YouTube-blocked modal once when API is healthy but YouTube DNS fails", async () => {
    const { statusStore } = await boot({
      internet: true,
      cloudflare: true,
      api: { ok: true, status: 200, failure: null },
      youtube: false,
      youtubeFailure: "dns",
      country: "RU",
      remoteStatus: null,
    });

    await vi.advanceTimersByTimeAsync(8_500);
    expect(statusStore.useConnectionStatusStore.getState().activeIssue).toBe(
      "youtube_blocked",
    );
    expect(statusStore.useConnectionStatusStore.getState().modalOpen).toBe(
      true,
    );
  });

  it("Scenario 3: shows one calm toast + sidebar badge (without auto-opening modal) on partial API degradation", async () => {
    const { statusStore, connectivity } = await boot({
      internet: true,
      cloudflare: true,
      api: { ok: true, status: 200, failure: null },
      youtube: true,
      youtubeFailure: null,
      country: "DE",
      remoteStatus: { status: "operational" },
    });

    connectivity.recordConnectivityFailure({
      method: "POST",
      path: "/v1/me/likes",
      status: 500,
      latencyMs: 120,
    });
    connectivity.recordConnectivityFailure({
      method: "POST",
      path: "/v1/me/likes",
      status: 500,
      latencyMs: 140,
    });

    await vi.waitFor(() =>
      expect(statusStore.useConnectionStatusStore.getState().activeIssue).toBe(
        "api_degraded",
      ),
    );
    expect(statusStore.useConnectionStatusStore.getState().modalOpen).toBe(
      false,
    );
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast.mock.calls[0]?.[0]).toBe(
      "connectivity.degraded_toast_title",
    );

    // clicking sidebar badge opens the modal
    statusStore.useConnectionStatusStore.getState().openModal();
    expect(statusStore.useConnectionStatusStore.getState().modalOpen).toBe(
      true,
    );
  });

  it("Scenario 4: honors status.json outage even when /health responds 200, and clears on recovery", async () => {
    const { probeNetwork, statusStore, controller } = await boot({
      internet: true,
      cloudflare: true,
      api: { ok: true, status: 200, failure: null },
      youtube: true,
      youtubeFailure: null,
      country: "DE",
      remoteStatus: {
        status: "outage",
        message: { ru: "Чиним базу" },
      },
    });

    await vi.advanceTimersByTimeAsync(8_500);
    const state = statusStore.useConnectionStatusStore.getState();
    expect(state.activeIssue).toBe("api_outage");
    expect(state.modalOpen).toBe(true);
    expect(state.youtubeReachable).toBe(true);
    expect(state.remoteMessage).toEqual({ ru: "Чиним базу" });

    // recover
    probeNetwork.mockResolvedValue({
      internet: true,
      cloudflare: true,
      api: { ok: true, status: 200, failure: null },
      youtube: true,
      youtubeFailure: null,
      country: "DE",
      remoteStatus: { status: "operational" },
    });

    const recovered = await controller.retryConnection();
    expect(recovered).toBe(true);
    expect(
      statusStore.useConnectionStatusStore.getState().activeIssue,
    ).toBeNull();
    expect(showToast).toHaveBeenCalledWith(
      "offline.back_online_title",
      "success",
      expect.any(Object),
    );
  });

  it("Scenario 5: one dropped probe is not an outage, nobody is scared", async () => {
    const down: NetProbeResult = {
      internet: true,
      cloudflare: true,
      api: { ok: false, failure: "timeout" },
      youtube: true,
      youtubeFailure: null,
      country: null,
      remoteStatus: { status: "operational" },
    };
    const up: NetProbeResult = {
      ...down,
      api: { ok: true, status: 200, failure: null },
    };
    const { probeNetwork, statusStore } = await boot(down);
    probeNetwork.mockResolvedValueOnce(down).mockResolvedValue(up);

    await vi.advanceTimersByTimeAsync(8_500 + 7_500);
    expect(probeNetwork).toHaveBeenCalledTimes(2);
    const state = statusStore.useConnectionStatusStore.getState();
    expect(state.activeIssue).toBeNull();
    expect(state.modalOpen).toBe(false);
  });

  it("Scenario 6: three failed probes in a row are an outage, the modal opens", async () => {
    const { probeNetwork, statusStore } = await boot({
      internet: true,
      cloudflare: true,
      api: { ok: false, failure: "timeout" },
      youtube: true,
      youtubeFailure: null,
      country: null,
      remoteStatus: { status: "operational" },
    });

    await vi.advanceTimersByTimeAsync(8_500 + 7_500);
    expect(probeNetwork).toHaveBeenCalledTimes(3);
    const state = statusStore.useConnectionStatusStore.getState();
    expect(state.activeIssue).toBe("api_outage");
    expect(state.modalOpen).toBe(true);
  });
});

import { describe, it, expect, beforeEach, vi } from "vitest";
import type { LinerElectronApi } from "@/../electron/preload";
import { useUpdaterStore } from "./updaterStore";

// the store only touches the updater part of the bridge
function stubElectron(api: Partial<LinerElectronApi>) {
  window.linerElectron = api as LinerElectronApi;
}

describe("updaterStore", () => {
  beforeEach(() => {
    useUpdaterStore.getState().reset();
    vi.restoreAllMocks();
  });

  it("handles check for updates when update is available", async () => {
    stubElectron({
      checkForUpdates: vi.fn().mockResolvedValue({
        available: true,
        version: "0.1.28",
        releaseNotes: "New features and bug fixes",
      }),
    });

    await useUpdaterStore.getState().checkForUpdates();

    const state = useUpdaterStore.getState();
    expect(state.status).toBe("available");
    expect(state.isDialogOpen).toBe(true);
    expect(state.updateInfo?.version).toBe("0.1.28");
    expect(state.updateInfo?.releaseNotes).toBe("New features and bug fixes");
  });

  it("handles skipping an update", async () => {
    stubElectron({
      checkForUpdates: vi.fn().mockResolvedValue({
        available: true,
        version: "0.1.28",
      }),
    });

    await useUpdaterStore.getState().checkForUpdates();
    expect(useUpdaterStore.getState().isDialogOpen).toBe(true);

    useUpdaterStore.getState().skipUpdate();
    expect(useUpdaterStore.getState().isDialogOpen).toBe(false);
    expect(useUpdaterStore.getState().dismissedVersion).toBe("0.1.28");

    // checking again shouldn't pop open the dialog if already dismissed
    await useUpdaterStore.getState().checkForUpdates();
    expect(useUpdaterStore.getState().isDialogOpen).toBe(false);
  });

  it("initiates download and tracks status transitions", async () => {
    const downloadMock = vi.fn().mockResolvedValue({ success: true });
    stubElectron({ downloadUpdate: downloadMock });

    useUpdaterStore.setState({
      status: "available",
      isDialogOpen: true,
      updateInfo: { version: "0.1.28" },
    });

    await useUpdaterStore.getState().startDownload();

    expect(downloadMock).toHaveBeenCalledTimes(1);
    const state = useUpdaterStore.getState();
    expect(state.status).toBe("downloading");
    expect(state.isDialogOpen).toBe(false);
  });

  it("shows the error when installing fails", async () => {
    stubElectron({
      quitAndInstall: vi.fn().mockRejectedValue(new Error("locked file")),
    });

    useUpdaterStore.setState({
      status: "downloaded",
      updateInfo: { version: "0.1.28" },
    });

    await useUpdaterStore.getState().installUpdate();
    expect(useUpdaterStore.getState()).toMatchObject({
      status: "error",
      error: "locked file",
    });
  });
});

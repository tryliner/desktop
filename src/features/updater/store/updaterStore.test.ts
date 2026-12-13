import { describe, it, expect, beforeEach } from "vitest";
import { useUpdaterStore } from "./updaterStore";

describe("updaterStore", () => {
  beforeEach(() => {
    useUpdaterStore.getState().reset();
    useUpdaterStore.setState({ dismissedVersion: null });
  });

  it("opens the dialog for an offered update", () => {
    useUpdaterStore
      .getState()
      .offerUpdate({ version: "0.1.28", releaseNotes: "Fixes" });

    const state = useUpdaterStore.getState();
    expect(state.status).toBe("available");
    expect(state.isDialogOpen).toBe(true);
    expect(state.updateInfo?.releaseNotes).toBe("Fixes");
  });

  it("does not reopen the dialog for a skipped version", () => {
    useUpdaterStore.getState().offerUpdate({ version: "0.1.28" });
    useUpdaterStore.getState().skipUpdate();
    useUpdaterStore.getState().offerUpdate({ version: "0.1.28" });
    expect(useUpdaterStore.getState().isDialogOpen).toBe(false);
  });

  it("tracks a download to the end", () => {
    useUpdaterStore.getState().offerUpdate({ version: "0.1.28" });
    useUpdaterStore.getState().startDownload();
    expect(useUpdaterStore.getState().status).toBe("downloading");
    expect(useUpdaterStore.getState().isDialogOpen).toBe(false);
    useUpdaterStore.getState().markDownloaded("0.1.28");
    expect(useUpdaterStore.getState().status).toBe("downloaded");
  });

  it("shows the error it is given", () => {
    useUpdaterStore.getState().fail("locked file");
    expect(useUpdaterStore.getState()).toMatchObject({
      status: "error",
      error: "locked file",
    });
  });
});

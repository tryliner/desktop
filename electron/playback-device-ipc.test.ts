import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ app: {}, ipcMain: {} }));

import { deviceIdOf, parseMachineId } from "./playback-device-ipc";

const GUID = "0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0";

describe("the id of this computer", () => {
  it("reads what each system prints", () => {
    expect(
      parseMachineId("win32", `\r\n    MachineGuid    REG_SZ    ${GUID}\r\n`),
    ).toBe(GUID);
    expect(parseMachineId("darwin", `  "IOPlatformUUID" = "${GUID}"`)).toBe(
      GUID,
    );
    expect(parseMachineId("linux", `${"ab".repeat(16)}\n`)).toBe(
      "ab".repeat(16),
    );
    expect(parseMachineId("linux", "uninitialized")).toBeNull();
  });

  it("is steady and does not show the system id", () => {
    expect(deviceIdOf(GUID)).toBe(deviceIdOf(GUID));
    expect(deviceIdOf(GUID)).toMatch(/^[\w-]{32}$/);
    expect(deviceIdOf(GUID)).not.toContain(GUID.slice(0, 8));
  });
});

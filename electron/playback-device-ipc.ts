import { app } from "electron";
import { createHmac, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { handleTrusted } from "./ipc-guard.js";
import { execFile } from "./spawn-tracker.js";

export interface PlaybackDeviceInfo {
  id: string;
  name: string;
}

const PURPOSE = "liner playback device";
const READ_TIMEOUT_MS = 4_000;

const output = (command: string, args: string[]) =>
  new Promise<string>((resolve, reject) => {
    execFile(command, args, { timeout: READ_TIMEOUT_MS }, (error, stdout) =>
      error ? reject(error) : resolve(String(stdout)),
    );
  });

export function parseMachineId(
  platform: NodeJS.Platform,
  text: string,
): string | null {
  if (platform === "win32")
    return /MachineGuid\s+REG_SZ\s+([\w-]{16,})/i.exec(text)?.[1] ?? null;
  if (platform === "darwin")
    return /"IOPlatformUUID"\s*=\s*"([\w-]{16,})"/.exec(text)?.[1] ?? null;
  return /^[0-9a-f]{32}\s*$/i.test(text) ? text.trim() : null;
}

function readMachineId(): Promise<string> {
  if (process.platform === "win32")
    return output("reg.exe", [
      "query",
      "HKLM\\SOFTWARE\\Microsoft\\Cryptography",
      "/v",
      "MachineGuid",
      "/reg:64",
    ]);
  if (process.platform === "darwin")
    return output("/usr/sbin/ioreg", ["-rd1", "-c", "IOPlatformExpertDevice"]);
  return fs.readFile("/etc/machine-id", "utf8");
}

async function storedId(): Promise<string> {
  const file = path.join(app.getPath("userData"), "playback-device");
  const known = await fs.readFile(file, "utf8").catch(() => "");
  if (known) return known;
  const made = randomUUID();
  await fs.writeFile(file, made).catch(() => {});
  return made;
}

export function deviceIdOf(machineId: string): string {
  return createHmac("sha256", machineId)
    .update(PURPOSE)
    .digest("base64url")
    .slice(0, 32);
}

async function readDevice(): Promise<PlaybackDeviceInfo> {
  const text = await readMachineId().catch(() => "");
  const machineId = parseMachineId(process.platform, text);
  return {
    id: machineId ? deviceIdOf(machineId) : await storedId(),
    name: os.hostname().replace(/\.local$/, ""),
  };
}

export function registerPlaybackDeviceIpc(): void {
  let device: Promise<PlaybackDeviceInfo> | null = null;
  handleTrusted("app:get-playback-device", () => (device ??= readDevice()));
}

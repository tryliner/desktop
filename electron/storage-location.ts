import fs from "node:fs";
import path from "node:path";
import { BrowserWindow, app, dialog } from "electron";
import { handleTrusted } from "./ipc-guard.js";
import { bestEffort, bestEffortAsync } from "./best-effort.js";
import { logger } from "./logger.js";

interface MoveResult {
  ok: boolean;
  to: string | null;
}

interface Pointer {
  dir?: string;
  pending?: { to: string | null };
  result?: MoveResult;
}

type PlanStatus =
  "ok" | "same" | "nested" | "unwritable" | "no-space" | "cancelled";

interface Plan {
  status: PlanStatus;
  target: string | null;
  bytes: number;
  freeBytes: number | null;
  existing: boolean;
}

const MOVABLE = [
  "IndexedDB",
  "Cache",
  "Code Cache",
  "Service Worker",
  "blob_storage",
  "Local Storage",
  "Session Storage",
  "Network",
  "GPUCache",
  "DawnGraphiteCache",
  "DawnWebGPUCache",
  "Shared Dictionary",
  "Partitions",
  "saved-tracks",
];

const KEPT_IN_SOURCE = ["Local State"];

const pointerFile = () =>
  path.join(app.getPath("userData"), "storage-location.json");

let approvedTarget: string | null = null;

function readPointer(): Pointer {
  try {
    const raw = JSON.parse(fs.readFileSync(pointerFile(), "utf8"));
    const pointer: Pointer = {};
    if (typeof raw.dir === "string" && raw.dir) pointer.dir = raw.dir;
    if (raw.pending && typeof raw.pending === "object") {
      pointer.pending = {
        to: typeof raw.pending.to === "string" ? raw.pending.to : null,
      };
    }
    if (raw.result && typeof raw.result === "object") {
      pointer.result = {
        ok: raw.result.ok === true,
        to: typeof raw.result.to === "string" ? raw.result.to : null,
      };
    }
    return pointer;
  } catch {
    return {};
  }
}

function writePointer(pointer: Pointer) {
  try {
    fs.writeFileSync(pointerFile(), JSON.stringify(pointer));
  } catch (error) {
    logger.warn("storage-location", "writing the pointer file failed:", error);
  }
}

function isWritable(dir: string): boolean {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.write-test-${process.pid}`);
    fs.writeFileSync(probe, "");
    fs.rmSync(probe, { force: true });
    return true;
  } catch {
    return false;
  }
}

function moveEntries(from: string, to: string): boolean {
  const moved: string[] = [];
  try {
    fs.mkdirSync(to, { recursive: true });
    for (const name of MOVABLE) {
      const source = path.join(from, name);
      if (!fs.existsSync(source)) continue;
      fs.cpSync(source, path.join(to, name), {
        recursive: true,
        force: true,
      });
      moved.push(name);
    }
    for (const name of KEPT_IN_SOURCE) {
      const source = path.join(from, name);
      if (!fs.existsSync(source)) continue;
      fs.cpSync(source, path.join(to, name), { force: true });
    }
  } catch {
    for (const name of moved) {
      fs.rmSync(path.join(to, name), { recursive: true, force: true });
    }
    return false;
  }
  for (const name of moved) {
    bestEffort(() =>
      fs.rmSync(path.join(from, name), { recursive: true, force: true }),
    );
  }
  return true;
}

async function directorySize(dir: string): Promise<number> {
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  let total = 0;
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += await directorySize(full);
    } else if (entry.isFile()) {
      await bestEffortAsync(async () => {
        total += (await fs.promises.stat(full)).size;
      });
    }
  }
  return total;
}

async function movableSize(root: string): Promise<number> {
  const sizes = await Promise.all(
    MOVABLE.map((name) => directorySize(path.join(root, name))),
  );
  return sizes.reduce((sum, size) => sum + size, 0);
}

function freeSpace(dir: string): number | null {
  try {
    const stats = fs.statfsSync(dir);
    return Number(stats.bavail) * Number(stats.bsize);
  } catch {
    return null;
  }
}

const normalize = (value: string) => {
  const resolved = path.resolve(value);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
};

const isInside = (parent: string, child: string) =>
  normalize(child).startsWith(normalize(parent) + path.sep);

export function storageRoot(): string {
  const { dir } = readPointer();
  return dir && fs.existsSync(dir) ? dir : app.getPath("userData");
}

export function applyStorageLocation() {
  const pointer = readPointer();
  const current = pointer.dir ?? app.getPath("userData");
  if (pointer.pending) {
    const target = pointer.pending.to ?? app.getPath("userData");
    const ok = current === target || moveEntries(current, target);
    const next: Pointer = { result: { ok, to: pointer.pending.to } };
    const dir = ok ? pointer.pending.to : (pointer.dir ?? null);
    if (dir) next.dir = dir;
    writePointer(next);
    pointer.dir = next.dir;
  }
  if (pointer.dir && isWritable(pointer.dir)) {
    app.setPath("sessionData", pointer.dir);
  }
}

async function plan(target: string | null): Promise<Plan> {
  const source = storageRoot();
  const destination = target ?? app.getPath("userData");
  const base = { target, bytes: 0, freeBytes: null, existing: false };
  if (normalize(source) === normalize(destination)) {
    return { ...base, status: "same" };
  }
  if (isInside(source, destination) || isInside(destination, source)) {
    return { ...base, status: "nested" };
  }
  const existedBefore = fs.existsSync(destination);
  const writable = isWritable(destination);
  const freeBytes = writable ? freeSpace(destination) : null;
  const existing =
    writable &&
    MOVABLE.some((name) => fs.existsSync(path.join(destination, name)));
  if (!existedBefore) {
    bestEffort(() => fs.rmdirSync(destination));
  }
  if (!writable) return { ...base, status: "unwritable" };
  const bytes = await movableSize(source);
  if (freeBytes !== null && freeBytes < bytes) {
    return { target, bytes, freeBytes, existing, status: "no-space" };
  }
  return { target, bytes, freeBytes, existing, status: "ok" };
}

function schedule(to: string | null) {
  const pointer = readPointer();
  writePointer({ ...pointer, pending: { to } });
  if (app.isPackaged) {
    app.relaunch();
  } else {
    app.once("will-quit", () => app.exit(75));
  }
  app.quit();
}

export function setupStorageLocation() {
  handleTrusted("storage:get-location", () => {
    const pointer = readPointer();
    const configured = pointer.dir ?? null;
    const result = pointer.result ?? null;
    if (result) writePointer({ ...pointer, result: undefined });
    return {
      custom: Boolean(configured),
      dir: storageRoot(),
      unavailable: Boolean(configured) && !fs.existsSync(configured as string),
      result,
    };
  });

  handleTrusted("storage:pick-location", async (event) => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    const options: Electron.OpenDialogOptions = {
      properties: ["openDirectory", "createDirectory"],
    };
    const picked = owner
      ? await dialog.showOpenDialog(owner, options)
      : await dialog.showOpenDialog(options);
    if (picked.canceled || picked.filePaths.length === 0) {
      return {
        status: "cancelled",
        target: null,
        bytes: 0,
        freeBytes: null,
        existing: false,
      };
    }
    const chosen = picked.filePaths[0];
    const target =
      path.basename(chosen).toLowerCase() === "liner"
        ? chosen
        : path.join(chosen, "Liner");
    const result = await plan(target);
    approvedTarget = result.status === "ok" ? target : null;
    return result;
  });

  handleTrusted("storage:plan-reset", () => plan(null));

  handleTrusted("storage:apply-location", async (_event, target: unknown) => {
    const next = typeof target === "string" && target ? target : null;
    if (next !== null && next !== approvedTarget) return "unwritable";
    const check = await plan(next);
    if (check.status !== "ok") return check.status;
    schedule(next);
    return "moving";
  });
}

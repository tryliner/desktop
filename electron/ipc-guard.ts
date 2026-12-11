import {
  ipcMain,
  shell,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
  type WebContents,
} from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** the built renderer the app loads; main sets APP_ROOT before any window opens */
function defaultAppDir(): string | undefined {
  const root = process.env.APP_ROOT;
  return root ? path.join(root, "dist") : undefined;
}

function comparable(p: string): string {
  const resolved = path.resolve(p);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

/**
 * True for the app's own pages: the dev server origin in development, else a file inside the
 * built renderer folder. Any other file:// page (a downloaded .html, a file in the temp folder)
 * is not the app and gets no trusted ipc.
 */
export function isAppUrl(
  url: string | undefined,
  devServerUrl = process.env.VITE_DEV_SERVER_URL,
  appDir = defaultAppDir(),
): boolean {
  if (!url) return false;
  let target: URL;
  try {
    target = new URL(url);
  } catch {
    return false;
  }
  if (devServerUrl) {
    try {
      return target.origin === new URL(devServerUrl).origin;
    } catch {
      return false;
    }
  }
  if (target.protocol !== "file:" || !appDir) return false;
  let file: string;
  try {
    file = comparable(fileURLToPath(target));
  } catch {
    return false;
  }
  const dir = comparable(appDir);
  return file.startsWith(dir + path.sep);
}

export function isTrustedSender(
  event: IpcMainEvent | IpcMainInvokeEvent,
): boolean {
  return isAppUrl(event.senderFrame?.url);
}

// The argument types a handler declares are what the app's own renderer sends; ipc itself
// carries untyped values, so handlers that matter still check what they get.
export function handleTrusted<Args extends unknown[]>(
  channel: string,
  handler: (event: IpcMainInvokeEvent, ...args: Args) => unknown,
): void {
  ipcMain.handle(channel, (event, ...args: unknown[]) => {
    if (!isTrustedSender(event))
      throw new Error(`untrusted sender for ${channel}`);
    return handler(event, ...(args as Args));
  });
}

export function onTrusted<Args extends unknown[]>(
  channel: string,
  listener: (event: IpcMainEvent, ...args: Args) => void,
): void {
  ipcMain.on(channel, (event, ...args: unknown[]) => {
    if (!isTrustedSender(event)) {
      event.returnValue = null;
      return;
    }
    listener(event, ...(args as Args));
  });
}

function openIfWeb(url: string): void {
  if (url.startsWith("https:") || url.startsWith("http:"))
    void shell.openExternal(url);
}

export function confineToApp(contents: WebContents): void {
  contents.setWindowOpenHandler(({ url }) => {
    openIfWeb(url);
    return { action: "deny" };
  });
  contents.on("will-navigate", (event, url) => {
    if (isAppUrl(url)) return;
    event.preventDefault();
    openIfWeb(url);
  });
  contents.on("will-redirect", (event, url) => {
    if (!isAppUrl(url)) event.preventDefault();
  });
}

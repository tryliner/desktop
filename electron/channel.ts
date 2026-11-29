import path from "node:path";
import type { App } from "electron";

declare const __LINER_CHANNEL__: string;

export const IS_STAGING = __LINER_CHANNEL__ === "staging";
export const UPDATES_DISABLED = IS_STAGING;

// a second dev copy next to the first (another account, another session): `LINER_PROFILE=2`
const DEV_PROFILE = /^[\w-]{1,32}$/;

export function useChannelData(app: App): void {
  if (IS_STAGING) {
    app.setPath("userData", path.join(app.getPath("appData"), "Liner Staging"));
  }
  const profile = process.env.LINER_PROFILE?.trim();
  if (!app.isPackaged && profile && DEV_PROFILE.test(profile)) {
    // its own data folder: its own sign-in, storage and single instance lock
    app.setPath("userData", `${app.getPath("userData")} (${profile})`);
  }
}

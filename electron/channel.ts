import path from "node:path";
import type { App } from "electron";

declare const __LINER_CHANNEL__: string;

export const IS_STAGING = __LINER_CHANNEL__ === "staging";
export const UPDATES_DISABLED = IS_STAGING;

// a second dev copy next to the first (another account, another session): `LINER_PROFILE=2`
const DEV_PROFILE = /^[\w-]{1,32}$/;
const PROFILE_ARG = "--liner-profile=";

export function devProfile(
  env: NodeJS.ProcessEnv = process.env,
  argv: string[] = process.argv,
): string | undefined {
  const passed = argv.find((arg) => arg.startsWith(PROFILE_ARG));
  const profile = (
    env.LINER_PROFILE ?? passed?.slice(PROFILE_ARG.length)
  )?.trim();
  return profile && DEV_PROFILE.test(profile) ? profile : undefined;
}

export function devProfileArgs(): string[] {
  const profile = devProfile();
  return profile ? [`${PROFILE_ARG}${profile}`] : [];
}

export function useChannelData(app: App): void {
  if (IS_STAGING) {
    app.setPath("userData", path.join(app.getPath("appData"), "Liner Staging"));
  }
  const profile = devProfile();
  if (!app.isPackaged && profile) {
    // its own data folder: its own sign-in, storage and single instance lock
    app.setPath("userData", `${app.getPath("userData")} (${profile})`);
  }
}

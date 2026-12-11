import { APP_VERSION } from "@/shared/config/version";

function detectOs(): string {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("win")) return "windows";
  if (ua.includes("mac")) return "macos";
  if (ua.includes("linux")) return "linux";
  return "desktop";
}

export const CLIENT_HEADERS = {
  "X-Api-Version": "2",
  "X-Liner-Platform": "desktop",
  "X-Liner-Version": APP_VERSION.slice(0, 32),
  "X-Liner-OS": detectOs(),
} as const;

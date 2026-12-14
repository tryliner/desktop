import { createHash } from "node:crypto";

export const YOUTUBE_MUSIC_ORIGIN = "https://music.youtube.com";

export interface PastedCookie {
  name: string;
  value: string;
}

export interface PastedWebSession {
  cookies: PastedCookie[];
  authUser?: string;
  pageId?: string;
}

const API_SID_COOKIES = ["SAPISID", "__Secure-3PAPISID"] as const;
const COOKIE_NAME = /^[\w.-]+$/;
const HEADER_NUMBER = /^\d{1,4}$/;
const PAGE_ID = /^\d{5,32}$/;

function parseCookieString(raw: string): PastedCookie[] {
  const cookies: PastedCookie[] = [];
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const name = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (COOKIE_NAME.test(name) && value && !/[\s;]/.test(value))
      cookies.push({ name, value });
  }
  return cookies;
}

function headerLines(text: string): Map<string, string> {
  const headers = new Map<string, string>();
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const colon = line.indexOf(":", line.startsWith(":") ? 1 : 0);
    if (colon > 0 && colon < line.length - 1) {
      headers.set(
        line.slice(0, colon).trim().toLowerCase(),
        line.slice(colon + 1).trim(),
      );
    } else if (line.endsWith(":") && i + 1 < lines.length) {
      headers.set(line.slice(0, -1).trim().toLowerCase(), lines[i + 1]!);
      i += 1;
    }
  }
  return headers;
}

export function parsePastedWebSession(text: string): PastedWebSession {
  const trimmed = text.trim();
  const headers = headerLines(trimmed);
  const cookieHeader = headers.get("cookie") ?? trimmed;
  const cookies = parseCookieString(cookieHeader);
  if (!cookies.some((cookie) => API_SID_COOKIES.includes(cookie.name as never)))
    throw new Error(
      "No YouTube sign-in cookies found. Copy the request headers of a music.youtube.com request while signed in.",
    );
  const authUser = headers.get("x-goog-authuser");
  const pageId = headers.get("x-goog-pageid");
  return {
    cookies,
    ...(authUser && HEADER_NUMBER.test(authUser) ? { authUser } : {}),
    ...(pageId && PAGE_ID.test(pageId) ? { pageId } : {}),
  };
}

export function apiSid(cookies: PastedCookie[]): string | null {
  for (const name of API_SID_COOKIES) {
    const found = cookies.find((cookie) => cookie.name === name);
    if (found) return found.value;
  }
  return null;
}

export function sapisidHash(
  sid: string,
  origin: string,
  nowMs: number = Date.now(),
): string {
  const timestamp = Math.floor(nowMs / 1000);
  const hash = createHash("sha1")
    .update(`${timestamp} ${sid} ${origin}`)
    .digest("hex");
  return `SAPISIDHASH ${timestamp}_${hash}`;
}

export function isStatsPingUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return (
      url.protocol === "https:" &&
      (url.hostname === "s.youtube.com" ||
        url.hostname === "music.youtube.com" ||
        url.hostname === "www.youtube.com") &&
      url.pathname.startsWith("/api/stats/")
    );
  } catch {
    return false;
  }
}

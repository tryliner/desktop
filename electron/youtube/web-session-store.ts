import { app, session, type Session } from "electron";
import fs from "node:fs";
import path from "node:path";
import {
  apiSid,
  parsePastedWebSession,
  YOUTUBE_MUSIC_ORIGIN,
} from "./web-session.js";

const PARTITION = "persist:youtube-web";
const COOKIE_LIFETIME_S = 2 * 365 * 24 * 60 * 60;

interface WebSessionMeta {
  authUser?: string;
  pageId?: string;
}

export interface YoutubeWebStatus {
  connected: boolean;
}

function metaPath(): string {
  return path.join(app.getPath("userData"), "auth", "youtube-web.json");
}

export function readMeta(): WebSessionMeta {
  try {
    return JSON.parse(fs.readFileSync(metaPath(), "utf8")) as WebSessionMeta;
  } catch {
    return {};
  }
}

function writeMeta(meta: WebSessionMeta | null): void {
  const file = metaPath();
  if (!meta) {
    fs.rmSync(file, { force: true });
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(meta), { mode: 0o600 });
}

export function webSession(): Session {
  return session.fromPartition(PARTITION);
}

export async function currentSid(ses: Session): Promise<string | null> {
  const cookies = await ses.cookies.get({ url: YOUTUBE_MUSIC_ORIGIN });
  return apiSid(cookies.map(({ name, value }) => ({ name, value })));
}

export async function status(): Promise<YoutubeWebStatus> {
  return { connected: Boolean(await currentSid(webSession())) };
}

export async function connect(text: string): Promise<YoutubeWebStatus> {
  const pasted = parsePastedWebSession(text);
  const ses = webSession();
  await ses.clearStorageData({ storages: ["cookies"] });
  const expirationDate = Math.floor(Date.now() / 1000) + COOKIE_LIFETIME_S;
  for (const cookie of pasted.cookies) {
    const hostOnly = cookie.name.startsWith("__Host-");
    await ses.cookies.set({
      url: YOUTUBE_MUSIC_ORIGIN,
      name: cookie.name,
      value: cookie.value,
      ...(hostOnly ? {} : { domain: ".youtube.com" }),
      path: "/",
      secure: true,
      sameSite: "no_restriction",
      expirationDate,
    });
  }
  writeMeta({ authUser: pasted.authUser, pageId: pasted.pageId });
  return status();
}

export async function disconnect(): Promise<YoutubeWebStatus> {
  await webSession().clearStorageData();
  writeMeta(null);
  return { connected: false };
}

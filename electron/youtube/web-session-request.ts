import { net, type Session } from "electron";
import {
  isStatsPingUrl,
  sapisidHash,
  YOUTUBE_MUSIC_ORIGIN,
} from "./web-session.js";
import { currentSid, readMeta, webSession } from "./web-session-store.js";

const REQUEST_TIMEOUT_MS = 20_000;
const VIDEO_ID = /^[\w-]{11}$/;
const CPN = /^[\w-]{16}$/;
const CLIENT_VERSION = /^[\d.]{1,32}$/;

interface WebResponse {
  status: number;
  body: string;
}

function send(
  ses: Session,
  url: string,
  method: "GET" | "POST",
  headers: Record<string, string>,
  body?: string,
): Promise<WebResponse> {
  return new Promise((resolve, reject) => {
    const request = net.request({
      url,
      method,
      session: ses,
      useSessionCookies: true,
      redirect: "follow",
    });
    for (const [name, value] of Object.entries(headers)) {
      try {
        request.setHeader(name, value);
      } catch {}
    }
    const timer = setTimeout(() => {
      request.abort();
      reject(new Error("YouTube Music request timed out."));
    }, REQUEST_TIMEOUT_MS);
    request.on("response", (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () => {
        clearTimeout(timer);
        resolve({
          status: response.statusCode,
          body: Buffer.concat(chunks).toString("utf8"),
        });
      });
      response.on("error", (error: Error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
    request.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    request.end(body);
  });
}

async function authHeaders(
  ses: Session,
  clientVersion: string,
): Promise<Record<string, string>> {
  const sid = await currentSid(ses);
  if (!sid) throw new Error("YouTube Music web session is not connected.");
  const meta = readMeta();
  return {
    authorization: sapisidHash(sid, YOUTUBE_MUSIC_ORIGIN),
    origin: YOUTUBE_MUSIC_ORIGIN,
    "x-origin": YOUTUBE_MUSIC_ORIGIN,
    "x-goog-authuser": meta.authUser ?? "0",
    ...(meta.pageId ? { "x-goog-pageid": meta.pageId } : {}),
    "x-youtube-client-name": "67",
    "x-youtube-client-version": clientVersion,
  };
}

export async function player(payload: unknown): Promise<unknown> {
  const { videoId, cpn, clientVersion } = (payload ?? {}) as Record<
    string,
    unknown
  >;
  if (
    typeof videoId !== "string" ||
    !VIDEO_ID.test(videoId) ||
    typeof cpn !== "string" ||
    !CPN.test(cpn) ||
    typeof clientVersion !== "string" ||
    !CLIENT_VERSION.test(clientVersion)
  )
    throw new Error("invalid player request");
  const ses = webSession();
  const response = await send(
    ses,
    `${YOUTUBE_MUSIC_ORIGIN}/youtubei/v1/player?prettyPrint=false`,
    "POST",
    {
      ...(await authHeaders(ses, clientVersion)),
      "content-type": "application/json",
    },
    JSON.stringify({
      videoId,
      cpn,
      contentCheckOk: true,
      racyCheckOk: true,
      context: {
        client: { clientName: "WEB_REMIX", clientVersion, hl: "en", gl: "US" },
        user: { lockedSafetyMode: false },
      },
    }),
  );
  if (response.status < 200 || response.status >= 300)
    throw new Error(
      `YouTube Music player failed with HTTP ${response.status}.`,
    );
  const body = JSON.parse(response.body) as Record<string, unknown>;
  return { playbackTracking: body.playbackTracking ?? null };
}

export async function ping(payload: unknown): Promise<void> {
  const { url, clientVersion } = (payload ?? {}) as Record<string, unknown>;
  if (
    typeof url !== "string" ||
    !isStatsPingUrl(url) ||
    typeof clientVersion !== "string" ||
    !CLIENT_VERSION.test(clientVersion)
  )
    throw new Error("invalid stats ping");
  const ses = webSession();
  const response = await send(
    ses,
    url,
    "GET",
    await authHeaders(ses, clientVersion),
  );
  if (response.status < 200 || response.status >= 300)
    throw new Error(`YouTube stats ping failed with HTTP ${response.status}.`);
}

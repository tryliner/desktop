import { app, session } from "electron";
import { keepsOwnCors, needsOpenCors, withOpenCors } from "./cors.js";
import {
  EDGE_REQUEST_URLS,
  isEdgeUrl,
  takeOrigin,
  rememberOrigin,
  watchClearance,
  withEdgeHeaders,
} from "./edge-headers.js";
import { simulatedResponseStatus } from "./netsim/install.js";
import {
  YOUTUBE_REQUEST_URLS,
  youtubeOriginFor,
} from "./youtube/request-origin.js";

export function installSessionHooks() {
  watchClearance(session.defaultSession);
  session.defaultSession.webRequest.onBeforeSendHeaders(
    {
      urls: [
        ...YOUTUBE_REQUEST_URLS,
        "*://api.music.apple.com/*",
        "*://amp-api.music.apple.com/*",
        ...EDGE_REQUEST_URLS,
      ],
    },
    (details, callback) => {
      if (isEdgeUrl(details.url)) {
        rememberOrigin(details.id, details.requestHeaders);
        callback({ requestHeaders: withEdgeHeaders(details.requestHeaders) });
        return;
      }
      const requestHeaders: Record<string, string> = {};
      let userAgentOverride: string | undefined;
      for (const [name, value] of Object.entries(details.requestHeaders)) {
        const lower = name.toLowerCase();
        if (lower === "x-liner-user-agent") {
          userAgentOverride = value;
        } else if (lower !== "origin" && lower !== "referer") {
          requestHeaders[name] = value;
        }
      }
      const origin = details.url.includes("music.apple.com/")
        ? "https://music.apple.com"
        : youtubeOriginFor(details.url);
      requestHeaders["Origin"] = origin;
      requestHeaders["Referer"] = `${origin}/`;
      if (userAgentOverride) {
        for (const name of Object.keys(requestHeaders)) {
          if (name.toLowerCase() === "user-agent") delete requestHeaders[name];
        }
        requestHeaders["User-Agent"] = userAgentOverride;
      }
      callback({ requestHeaders });
    },
  );

  const localApi = app.isPackaged ? undefined : process.env.VITE_API_URL;

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const needsOrigin =
      isEdgeUrl(details.url) ||
      Boolean(localApi && details.url.startsWith(localApi));
    const cors = needsOpenCors(details.url, !app.isPackaged)
      ? withOpenCors(
          details.responseHeaders,
          details.method,
          keepsOwnCors(details.url, !app.isPackaged),
          needsOrigin
            ? takeOrigin(
                details.id,
                details.referrer || details.webContents?.getURL(),
              )
            : undefined,
        )
      : {};
    const statusLine = simulatedResponseStatus(details.url, details.method);
    callback(
      statusLine
        ? {
            responseHeaders: details.responseHeaders,
            ...cors,
            statusLine,
          }
        : cors,
    );
  });
}

const CORS_HEADERS = new Set([
  "access-control-allow-origin",
  "access-control-allow-headers",
  "access-control-allow-methods",
  "access-control-allow-credentials",
  "access-control-expose-headers",
  "access-control-max-age",
]);

const PREFLIGHT_STATUS_LINE = "HTTP/1.1 200 OK";

const LINER_DOMAINS = ["tryliner.fun", "liner.wtf"];

function onDomain(host: string, domains: readonly string[]): boolean {
  return domains.some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
}

const OPEN_CORS_DOMAINS = [
  ...LINER_DOMAINS,
  "youtube.com",
  "googlevideo.com",
  "ytimg.com",
  "ggpht.com",
  "googleusercontent.com",
  "soundcloud.com",
  "sndcdn.com",
  "soundcloud.cloud",
  "spotify.com",
  "spotifycdn.com",
  "spotify.link",
  "scdn.co",
  "deezer.com",
  "dzcdn.net",
  "music.apple.com",
  "mzstatic.com",
  "genius.com",
  "r2.cloudflarestorage.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
];

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function needsOpenCors(url: string, allowLoopback = false): boolean {
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return false;
  }
  if (allowLoopback && LOOPBACK_HOSTS.has(host)) return true;
  return onDomain(host, OPEN_CORS_DOMAINS);
}

export function keepsOwnCors(url: string, allowLoopback = false): boolean {
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return false;
  }
  if (allowLoopback && LOOPBACK_HOSTS.has(host)) return true;
  return onDomain(host, LINER_DOMAINS);
}

export type ResponseHeaders = Record<string, string[]>;

export interface CorsResponse {
  responseHeaders: ResponseHeaders;
  statusLine?: string;
}

function allowsCredentials(headers: ResponseHeaders | undefined): boolean {
  return Object.entries(headers ?? {}).some(
    ([name, value]) =>
      name.toLowerCase() === "access-control-allow-credentials" &&
      value.some((entry) => entry.trim().toLowerCase() === "true"),
  );
}

const EDGE_EXPOSED_HEADERS = [
  "cf-mitigated",
  "x-edge-emulator",
  "retry-after",
  "date",
  "x-request-id",
  "x-instance",
  "x-liner-instance",
];

const APP_REQUEST_HEADERS =
  "authorization, content-type, x-liner-signature, x-liner-timestamp, x-liner-nonce, x-liner-user-agent";

function credentialedPreflight(
  headers: ResponseHeaders | undefined,
  origin: string,
): CorsResponse {
  const responseHeaders: ResponseHeaders = {};
  let allowedHeaders: string[] | undefined;
  for (const [name, value] of Object.entries(headers ?? {})) {
    const lower = name.toLowerCase();
    if (lower === "access-control-allow-headers") allowedHeaders = value;
    else if (!CORS_HEADERS.has(lower)) responseHeaders[name] = value;
  }
  responseHeaders["access-control-allow-origin"] = [origin];
  responseHeaders["access-control-allow-credentials"] = ["true"];
  responseHeaders["access-control-allow-headers"] = allowedHeaders?.some(
    (entry) => entry.trim(),
  )
    ? allowedHeaders
    : [APP_REQUEST_HEADERS];
  responseHeaders["access-control-allow-methods"] = [
    "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS",
  ];
  responseHeaders["access-control-max-age"] = ["600"];
  return { responseHeaders, statusLine: PREFLIGHT_STATUS_LINE };
}

export function withOpenCors(
  headers: ResponseHeaders | undefined,
  method: string,
  ownCors = false,
  origin?: string,
): CorsResponse {
  if (ownCors && origin && method !== "OPTIONS") {
    const responseHeaders: ResponseHeaders = {};
    const exposed = new Set(EDGE_EXPOSED_HEADERS);
    for (const [name, value] of Object.entries(headers ?? {})) {
      const lower = name.toLowerCase();
      if (lower === "access-control-expose-headers") {
        for (const entry of value.join(",").split(",")) {
          if (entry.trim()) exposed.add(entry.trim().toLowerCase());
        }
      } else if (!CORS_HEADERS.has(lower)) responseHeaders[name] = value;
    }
    responseHeaders["access-control-allow-origin"] = [origin];
    responseHeaders["access-control-allow-credentials"] = ["true"];
    responseHeaders["access-control-expose-headers"] = [
      [...exposed].join(", "),
    ];
    return { responseHeaders };
  }
  if (ownCors && headers && allowsCredentials(headers))
    return { responseHeaders: headers };
  if (ownCors && origin && method === "OPTIONS")
    return credentialedPreflight(headers, origin);
  const responseHeaders: ResponseHeaders = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    if (!CORS_HEADERS.has(name.toLowerCase())) responseHeaders[name] = value;
  }
  responseHeaders["access-control-allow-origin"] = ["*"];
  responseHeaders["access-control-allow-headers"] = ["*, authorization"];
  responseHeaders["access-control-allow-methods"] = [
    "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS",
  ];
  responseHeaders["access-control-expose-headers"] = ["*"];
  responseHeaders["access-control-max-age"] = ["600"];
  return method === "OPTIONS"
    ? { responseHeaders, statusLine: PREFLIGHT_STATUS_LINE }
    : { responseHeaders };
}

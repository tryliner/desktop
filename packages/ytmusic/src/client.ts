/**
 * The InnerTube transport: one POST to `<origin>/youtubei/v1/<endpoint>` as a given client
 * profile. Everything app specific (where visitor data comes from, a signed-in account's OAuth
 * header, how the user agent is overridden) comes in through {@link InnertubeClientOptions}.
 */

/** A youtube client InnerTube knows: its name, version and the origin it talks to. */
export interface InnertubeProfile {
  clientName: string;
  clientVersion: string;
  /** the numeric `x-youtube-client-name` of the client */
  clientIdHeader: string;
  origin: string;
  userAgent?: string;
  includeUserAgentInContext?: boolean;
  requiresJsPlayer?: boolean;
  /** requests of this profile carry the signed-in account's OAuth header */
  acceptsOAuth?: boolean;
  extraContext?: Record<string, string | number>;
}

/**
 * YouTube Music's web client. Bump `clientVersion` when youtube starts refusing it (the version
 * music.youtube.com sends today is in any of its requests).
 */
export const WEB_REMIX_PROFILE: InnertubeProfile = {
  clientName: "WEB_REMIX",
  clientVersion: "1.20260911.08.00",
  clientIdHeader: "67",
  origin: "https://music.youtube.com",
};

/** youtube.com's web client: channel pages and plain video metadata. */
export const WEB_PROFILE: InnertubeProfile = {
  clientName: "WEB",
  clientVersion: "2.20260910.00.00",
  clientIdHeader: "1",
  origin: "https://www.youtube.com",
};

/** An InnerTube answer that is not data: `status` 0 for a network error, 404 for a missing entity. */
export class InnertubeError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "InnertubeError";
  }
}

/** Per request: which client to talk as, optional region/language overrides, and how to cancel. */
export interface InnertubeRequestOptions {
  profile?: InnertubeProfile;
  signal?: AbortSignal;
  gl?: string;
  hl?: string;
}

/**
 * Sends one InnerTube request and answers its json body.
 * @throws InnertubeError for an http error, a network error (status 0) or invalid json (502)
 */
export type InnertubeRequest = (
  endpoint: string,
  body: Record<string, unknown>,
  options?: InnertubeRequestOptions,
) => Promise<unknown>;

/** What {@link createInnertubeRequest} needs from the app; all of it is optional. */
export interface InnertubeClientOptions {
  /** default: the global fetch */
  fetch?: (input: string, init: RequestInit) => Promise<Response>;
  /** the visitor data of this ip (see `createVisitorDataStore`); without it requests still work */
  visitorData?: () => Promise<string>;
  /** youtube refused the session (401/403): forget the visitor data, the request is sent once more */
  onSessionRejected?: () => void;
  /** the signed-in account's `Authorization` header, for profiles with `acceptsOAuth` */
  authorization?: (signal?: AbortSignal) => Promise<string | null>;
  /** the brand account to act as when signed in (`onBehalfOfUser`) */
  onBehalfOfUser?: () => string | null;
  /** a header the transport turns into the request's user agent (browsers cannot set it) */
  userAgentHeader?: string;
  /** per request, default 12 s */
  timeoutMs?: number;
}

const SESSION_REJECTED = new Set([401, 403]);
const DEFAULT_TIMEOUT_MS = 12_000;

function clientContext(
  profile: InnertubeProfile,
  visitorData: string,
  overrides?: { gl?: string; hl?: string },
): Record<string, unknown> {
  return {
    clientName: profile.clientName,
    clientVersion: profile.clientVersion,
    hl: overrides?.hl ?? "en",
    gl: overrides?.gl ?? "US",
    ...(visitorData ? { visitorData } : {}),
    ...(profile.includeUserAgentInContext && profile.userAgent
      ? { userAgent: profile.userAgent }
      : {}),
    ...profile.extraContext,
  };
}

/** The `user` part of an InnerTube context: who the request acts as. */
export function userContext(
  onBehalfOfUser: string | null,
): Record<string, unknown> {
  return {
    lockedSafetyMode: false,
    ...(onBehalfOfUser ? { onBehalfOfUser } : {}),
  };
}

function headers(
  profile: InnertubeProfile,
  visitorData: string,
  authorization: string | null,
  userAgentHeader: string | undefined,
): Record<string, string> {
  return {
    ...(authorization ? { authorization } : {}),
    "content-type": "application/json",
    accept: "application/json",
    "x-youtube-client-name": profile.clientIdHeader,
    "x-youtube-client-version": profile.clientVersion,
    "x-origin": profile.origin,
    ...(visitorData ? { "x-goog-visitor-id": visitorData } : {}),
    ...(profile.userAgent && userAgentHeader
      ? { [userAgentHeader]: profile.userAgent }
      : {}),
  };
}

/**
 * An {@link InnertubeRequest} on top of `fetch`. Talks as WEB_REMIX unless a request names
 * another profile; a 401/403 drops the visitor data (`onSessionRejected`) and is retried once.
 */
export function createInnertubeRequest(
  options: InnertubeClientOptions = {},
): InnertubeRequest {
  const send = options.fetch ?? ((input, init) => fetch(input, init));
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return async (endpoint, body, requestOptions = {}) => {
    const profile = requestOptions.profile ?? WEB_REMIX_PROFILE;
    const { signal } = requestOptions;
    const authorization =
      profile.acceptsOAuth && options.authorization
        ? await options.authorization(signal).catch(() => null)
        : null;
    const url = `${profile.origin}/youtubei/v1/${endpoint}?prettyPrint=false`;

    const attempt = async (): Promise<Response> => {
      const visitorData = options.visitorData
        ? await options.visitorData().catch(() => "")
        : "";
      const payload = {
        ...body,
        context: {
          client: clientContext(profile, visitorData, {
            gl: requestOptions.gl,
            hl: requestOptions.hl,
          }),
          user: userContext(
            authorization ? (options.onBehalfOfUser?.() ?? null) : null,
          ),
        },
      };
      try {
        return await send(url, {
          method: "POST",
          headers: headers(
            profile,
            visitorData,
            authorization,
            options.userAgentHeader,
          ),
          body: JSON.stringify(payload),
          signal: signal
            ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
            : AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (signal?.aborted) throw error;
        throw new InnertubeError("YouTube Music is unreachable.", 0);
      }
    };

    let response = await attempt();
    if (SESSION_REJECTED.has(response.status) && options.onSessionRejected) {
      options.onSessionRejected();
      response = await attempt();
    }
    if (!response.ok) {
      throw new InnertubeError(
        `YouTube Music ${endpoint} failed with HTTP ${response.status}.`,
        response.status,
      );
    }
    try {
      return (await response.json()) as unknown;
    } catch {
      throw new InnertubeError(
        `YouTube Music ${endpoint} returned invalid JSON.`,
        502,
      );
    }
  };
}

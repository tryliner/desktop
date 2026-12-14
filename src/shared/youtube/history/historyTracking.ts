import { getYoutubeAuthorization } from "../auth/youtubeAuthSession";
import { postInnertube, WEB_REMIX_PROFILE } from "../innertube/innertubeClient";
import { TV_PROFILE } from "../innertube/playbackProfiles";
import { createCpn, requestTvPlayer } from "../tv/tvPlayerRequest";
import { getTvSession, solveTvN } from "../tv/tvWorker";
import {
  readPlaybackTracking,
  type PingClient,
  type PlaybackTracking,
} from "./playbackTracking";
import { requestWebPlayer, sendWebPing } from "./youtubeWebSession";

export interface TrackingSource {
  label: string;
  tracking: PlaybackTracking;
  client: PingClient;
  send: (url: string) => Promise<void>;
}

function webRemixClient(cpn: string): PingClient {
  return {
    name: WEB_REMIX_PROFILE.clientName,
    version: WEB_REMIX_PROFILE.clientVersion,
    cpn,
  };
}

export async function webSessionTracking(
  videoId: string,
): Promise<TrackingSource | null> {
  const cpn = createCpn();
  const client = webRemixClient(cpn);
  const tracking = readPlaybackTracking(
    await requestWebPlayer(videoId, cpn, client.version),
  );
  if (!tracking) return null;
  return {
    label: "WEB_REMIX web session",
    tracking,
    client,
    send: (url) => sendWebPing(url, client.version),
  };
}

async function sendOauthPing(
  url: string,
  authorization: string,
): Promise<void> {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      authorization: (await getYoutubeAuthorization()) ?? authorization,
    },
    credentials: "omit",
  });
  if (!response.ok)
    throw new Error(`YouTube stats ping failed with HTTP ${response.status}.`);
}

export async function webRemixTracking(
  videoId: string,
  authorization: string,
  signal?: AbortSignal,
): Promise<TrackingSource | null> {
  const cpn = createCpn();
  const body = await postInnertube(
    "player",
    { videoId, cpn, contentCheckOk: true, racyCheckOk: true },
    { profile: { ...WEB_REMIX_PROFILE, acceptsOAuth: true }, signal },
  );
  const tracking = readPlaybackTracking(body);
  if (!tracking) return null;
  return {
    label: "WEB_REMIX",
    tracking,
    client: webRemixClient(cpn),
    send: (url) => sendOauthPing(url, authorization),
  };
}

export async function tvTracking(
  videoId: string,
  authorization: string,
  signal?: AbortSignal,
): Promise<TrackingSource | null> {
  const session = await getTvSession();
  const { signatureTimestamp } = await solveTvN(session.playerId, []);
  const cpn = createCpn();
  const body = await requestTvPlayer({
    videoId,
    session,
    signatureTimestamp,
    authorization,
    cpn,
    signal,
  });
  const tracking = readPlaybackTracking(body);
  if (!tracking) return null;
  return {
    label: "TVHTML5",
    tracking,
    client: {
      name: TV_PROFILE.clientName,
      version: session.clientVersion,
      cpn,
    },
    send: (url) => sendOauthPing(url, authorization),
  };
}

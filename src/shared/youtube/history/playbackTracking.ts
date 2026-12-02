import { recordAt, stringValue } from "@/shared/utils/json";

export interface PlaybackTracking {
  playbackUrl: string;
  watchtimeUrl: string;
}

export interface PingClient {
  name: string;
  version: string;
  cpn: string;
}

export interface WatchtimeSegment {
  startSec: number;
  endSec: number;
  positionSec: number;
  durationSec: number;
  elapsedSec: number;
  state: "playing" | "paused";
  final: boolean;
}

const seconds = (value: number) =>
  String(Math.max(0, Math.round(value * 1000) / 1000));

function baseUrlAt(body: unknown, key: string): string | undefined {
  return stringValue(recordAt(body, "playbackTracking", key)?.baseUrl);
}

export function readPlaybackTracking(body: unknown): PlaybackTracking | null {
  const playbackUrl = baseUrlAt(body, "videostatsPlaybackUrl");
  const watchtimeUrl = baseUrlAt(body, "videostatsWatchtimeUrl");
  if (!playbackUrl || !watchtimeUrl) return null;
  return { playbackUrl, watchtimeUrl };
}

function withClient(baseUrl: string, client: PingClient): URL {
  const url = new URL(baseUrl);
  url.searchParams.set("ver", "2");
  url.searchParams.set("c", client.name);
  url.searchParams.set("cver", client.version);
  url.searchParams.set("cpn", client.cpn);
  return url;
}

export function buildPlaybackPing(
  tracking: PlaybackTracking,
  client: PingClient,
  durationSec: number,
): string {
  const url = withClient(tracking.playbackUrl, client);
  url.searchParams.set("cmt", "0");
  url.searchParams.set("fs", "0");
  url.searchParams.set("rt", "0");
  url.searchParams.set("len", seconds(durationSec));
  return url.toString();
}

export function buildWatchtimePing(
  tracking: PlaybackTracking,
  client: PingClient,
  segment: WatchtimeSegment,
): string {
  const url = withClient(tracking.watchtimeUrl, client);
  url.searchParams.set("cmt", seconds(segment.positionSec));
  url.searchParams.set("st", seconds(segment.startSec));
  url.searchParams.set("et", seconds(segment.endSec));
  url.searchParams.set("len", seconds(segment.durationSec));
  url.searchParams.set("rt", seconds(segment.elapsedSec));
  url.searchParams.set("state", segment.state);
  if (segment.final) url.searchParams.set("final", "1");
  return url.toString();
}

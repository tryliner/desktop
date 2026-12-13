import { InnertubeError } from "../innertube/innertubeClient";

export interface TvSession {
  poToken: string;
  livingRoomPoTokenId: string;
  visitorData: string;
  clientVersion: string;
  playerId: string;
}

export interface TvSolveResult {
  signatureTimestamp: number;
  values: string[];
}

function unavailable(): Promise<never> {
  return Promise.reject(
    new InnertubeError("YouTube TV playback needs the desktop app.", 501),
  );
}

export function getTvSession(): Promise<TvSession> {
  return unavailable();
}

export function solveTvN(
  _playerId: string,
  _values: string[],
): Promise<TvSolveResult> {
  return unavailable();
}

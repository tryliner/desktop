import { toClientTrack } from "@/shared/api";
import type { ProfileModule as ApiModule, Track } from "@/shared/contracts";
import { toSquareArtworkUrl } from "@/shared/youtube/innertube/innertubeThumbnail";
import type { ProfileModule, ProfileTrack } from "../model/types";

const COVER_SIZE = 256;

type ReadyModule<T extends ApiModule["type"]> = Extract<
  ApiModule,
  { type: T; state: "ready" }
>;

function coverUrl(url: string | undefined): string | undefined {
  return url ? toSquareArtworkUrl(url, COVER_SIZE) : undefined;
}

function profileTrack(track: Track): ProfileTrack {
  return {
    title: track.title,
    artist: track.artists.map((artist) => artist.name).join(", "),
    coverUrl: coverUrl(track.cover?.url),
    playable: toClientTrack(track),
  };
}

function topTracks(module: ReadyModule<"top_tracks">): ProfileModule {
  return {
    kind: "top-tracks",
    tracks: module.data.items.map((item) => profileTrack(item.track)),
    listenedMs: module.data.listenedMs,
  };
}

function topArtists(module: ReadyModule<"top_artists">): ProfileModule {
  return {
    kind: "top-artists",
    artists: module.data.items.map((item) => ({
      id: item.artist.id,
      name: item.artist.name,
      imageUrl: coverUrl(item.cover?.url),
    })),
  };
}

function recent(module: ReadyModule<"recent_tracks">): ProfileModule {
  return {
    kind: "recent",
    tracks: module.data.items.map((item) => ({
      ...profileTrack(item.track),
      playedAt: Date.parse(item.playedAt),
    })),
  };
}

function listeningModule(module: ApiModule): ProfileModule | null {
  if (module.state !== "ready") return null;
  switch (module.type) {
    case "top_tracks":
      return topTracks(module);
    case "top_artists":
      return topArtists(module);
    case "recent_tracks":
      return recent(module);
    default:
      return null;
  }
}

export function listeningModules(modules: ApiModule[]): ProfileModule[] {
  return modules.flatMap((module) => listeningModule(module) ?? []);
}

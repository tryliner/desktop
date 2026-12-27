import type { MprisTrackInfo } from "../../src/features/mpris";
import { NO_TRACK, TRACK_PATH_PREFIX } from "./constants.js";
import type { MprisDbusModule, MprisDbusVariant } from "./types.js";

export interface MetadataEntry {
  signature: string;
  value: unknown;
}

export type Metadata = Record<string, MetadataEntry>;

export function trackPathFor(trackId: string): string {
  const encoded = Buffer.from(trackId, "utf8").toString("hex") || "unknown";
  return `${TRACK_PATH_PREFIX}${encoded}`;
}

function isSupportedArtUrl(url: string): boolean {
  return /^(https?:|file:)/i.test(url);
}

export function buildMetadata(
  track: MprisTrackInfo | null,
  durationUs: number,
): Metadata {
  if (!track) {
    return {
      "mpris:trackid": { signature: "o", value: NO_TRACK },
    };
  }
  const metadata: Metadata = {
    "mpris:trackid": { signature: "o", value: trackPathFor(track.id) },
    "xesam:title": { signature: "s", value: track.title },
    "xesam:artist": {
      signature: "as",
      value: track.artist ? [track.artist] : [],
    },
  };
  if (track.album) {
    metadata["xesam:album"] = { signature: "s", value: track.album };
  }
  if (track.coverUrl && isSupportedArtUrl(track.coverUrl)) {
    metadata["mpris:artUrl"] = { signature: "s", value: track.coverUrl };
  }
  if (durationUs > 0) {
    metadata["mpris:length"] = { signature: "x", value: durationUs };
  }
  return metadata;
}

export function metadataFingerprint(metadata: Metadata): string {
  return JSON.stringify(
    Object.keys(metadata)
      .sort()
      .map((key) => [key, metadata[key].signature, metadata[key].value]),
  );
}

export function toDbusMetadata(
  metadata: Metadata,
  dbus: MprisDbusModule | null,
): Record<string, MprisDbusVariant> {
  const result: Record<string, MprisDbusVariant> = {};
  if (!dbus) return result;
  for (const [key, entry] of Object.entries(metadata)) {
    result[key] = new dbus.Variant(entry.signature, entry.value);
  }
  return result;
}

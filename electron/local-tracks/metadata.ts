import path from "node:path";
import { parseFile } from "music-metadata";

export interface LocalTrackTags {
  title: string;
  artist: string;
  album?: string;
  durationMs: number;
  mimeType: string;
  cover?: { data: Uint8Array; extension: string };
}

const MIME_BY_EXTENSION: Record<string, string> = {
  mp3: "audio/mpeg",
  flac: "audio/flac",
  m4a: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  wav: "audio/wav",
  webm: "audio/webm",
};

const EXTENSION_BY_IMAGE_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function sniffImageExtension(data: Uint8Array): string | undefined {
  if (
    data.length >= 3 &&
    data[0] === 0xff &&
    data[1] === 0xd8 &&
    data[2] === 0xff
  ) {
    return "jpg";
  }
  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47
  ) {
    return "png";
  }
  if (
    data.length >= 12 &&
    data[0] === 0x52 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x46 &&
    data[8] === 0x57 &&
    data[9] === 0x45 &&
    data[10] === 0x42 &&
    data[11] === 0x50
  ) {
    return "webp";
  }
  if (
    data.length >= 6 &&
    data[0] === 0x47 &&
    data[1] === 0x49 &&
    data[2] === 0x46
  ) {
    return "gif";
  }
  return undefined;
}

export function audioExtension(filePath: string): string {
  return path.extname(filePath).slice(1).toLowerCase();
}

export function mimeTypeFor(filePath: string): string {
  return (
    MIME_BY_EXTENSION[audioExtension(filePath)] ?? "application/octet-stream"
  );
}

function namesFromFileName(filePath: string): {
  title: string;
  artist: string;
} {
  const base = path.basename(filePath, path.extname(filePath)).trim();
  const cleaned = base.replace(/^\d{1,3}[\s.\-_]+/, "").trim() || base;
  const separator = cleaned.indexOf(" - ");
  if (separator > 0) {
    return {
      artist: cleaned.slice(0, separator).trim(),
      title: cleaned.slice(separator + 3).trim(),
    };
  }
  return { title: cleaned, artist: "" };
}

export async function readLocalTrackTags(
  filePath: string,
): Promise<LocalTrackTags> {
  const fallback = namesFromFileName(filePath);
  const mimeType = mimeTypeFor(filePath);
  try {
    const { common, format } = await parseFile(filePath, { duration: true });
    const picture = common.picture?.[0];
    const coverExtension = picture
      ? (EXTENSION_BY_IMAGE_MIME[picture.format.toLowerCase()] ??
        sniffImageExtension(picture.data))
      : undefined;
    return {
      title: common.title?.trim() || fallback.title,
      artist:
        common.artists?.join(", ").trim() ||
        common.artist?.trim() ||
        fallback.artist,
      ...(common.album?.trim() ? { album: common.album.trim() } : {}),
      durationMs: Math.round((format.duration ?? 0) * 1000),
      mimeType,
      ...(picture && coverExtension
        ? { cover: { data: picture.data, extension: coverExtension } }
        : {}),
    };
  } catch {
    return { ...fallback, durationMs: 0, mimeType };
  }
}

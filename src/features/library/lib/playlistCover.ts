import { api, ApiError } from "@/shared/api";

export const COVER_OUTPUT_SIDE = 1024;
export const COVER_MAX_PICK_BYTES = 40 * 1024 * 1024;

const PICKABLE = ["image/png", "image/jpeg", "image/webp"];

export type PlaylistCoverErrorKey =
  | "image_type"
  | "image_animated"
  | "image_too_big"
  | "image_too_small"
  | "media_unavailable"
  | "rate_limited"
  | "upload_failed"
  | "failed";

export class PlaylistCoverError extends Error {
  constructor(
    readonly key: PlaylistCoverErrorKey,
    options?: { cause?: unknown },
  ) {
    super(key, options);
    this.name = "PlaylistCoverError";
  }
}

const API_ERRORS: Record<string, PlaylistCoverErrorKey> = {
  UNSUPPORTED_IMAGE: "image_type",
  IMAGE_TOO_LARGE: "image_too_big",
  IMAGE_TOO_SMALL: "image_too_small",
  IMAGE_NOT_SQUARE: "upload_failed",
  UPLOAD_MISMATCH: "upload_failed",
  UPLOAD_MISSING: "upload_failed",
  UPLOAD_NOT_FOUND: "upload_failed",
  MEDIA_UNAVAILABLE: "media_unavailable",
  RATE_LIMITED: "rate_limited",
};

export function playlistCoverErrorKey(error: unknown): PlaylistCoverErrorKey {
  if (error instanceof PlaylistCoverError) return error.key;
  if (error instanceof ApiError && error.code && API_ERRORS[error.code]) {
    if (error.code === "UNSUPPORTED_IMAGE" && /animated/i.test(error.message)) {
      return "image_animated";
    }
    return API_ERRORS[error.code];
  }
  return "failed";
}

export function checkPickedFile(file: File): PlaylistCoverErrorKey | null {
  if (file.type === "image/gif") return "image_animated";
  if (!PICKABLE.includes(file.type)) return "image_type";
  if (file.size > COVER_MAX_PICK_BYTES) return "image_too_big";
  return null;
}

export interface CoverCrop {
  x: number;
  y: number;
  side: number;
}

export function centerCropOf(width: number, height: number): CoverCrop {
  const side = Math.min(width, height);
  return { side, x: (width - side) / 2, y: (height - side) / 2 };
}

export function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new PlaylistCoverError("image_type"));
    };
    image.src = url;
  });
}

export function outputSideOf(crop: CoverCrop): number {
  return Math.max(200, Math.min(COVER_OUTPUT_SIDE, Math.floor(crop.side)));
}

export async function renderCover(
  image: HTMLImageElement,
  crop: CoverCrop,
): Promise<Blob> {
  const side = outputSideOf(crop);
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) throw new PlaylistCoverError("failed");
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    crop.x,
    crop.y,
    crop.side,
    crop.side,
    0,
    0,
    side,
    side,
  );
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.92),
  );
  if (!blob || blob.type !== "image/webp") {
    throw new PlaylistCoverError("failed");
  }
  return blob;
}

export function preloadImage(url: string, timeoutMs = 8000): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image();
    const timer = window.setTimeout(() => resolve(false), timeoutMs);
    image.crossOrigin = "anonymous";
    image.onload = () => {
      window.clearTimeout(timer);
      resolve(true);
    };
    image.onerror = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    image.src = url;
  });
}

export async function uploadPlaylistCover(playlistId: string, blob: Blob) {
  const upload = await api.createPlaylistCoverUpload(playlistId, {
    contentType: "image/webp",
    size: blob.size,
  });
  const response = await fetch(upload.url, {
    method: upload.method,
    headers: { "content-type": upload.headers["content-type"] },
    body: blob,
  }).catch((cause: unknown) => {
    throw new PlaylistCoverError("upload_failed", { cause });
  });
  if (!response.ok) throw new PlaylistCoverError("upload_failed");
  return api.finishPlaylistCover(playlistId, upload.uploadId);
}

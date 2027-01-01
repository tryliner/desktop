import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { FaUser } from "react-icons/fa";
import { cn } from "@/shared/lib";

const ANIMATED_OR_VECTOR_RE = /\.(?:gif|svg)(?:$|[?#])|^data:image\/svg/i;

function drawStep(
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dest: HTMLCanvasElement,
  size: number,
): CanvasRenderingContext2D | null {
  dest.width = size;
  dest.height = size;
  const ctx = dest.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, size, size);
  return ctx;
}

/**
 * Step-down 2x halving onto `canvas` to prevent aliasing when a large avatar
 * is rendered into a small box (e.g. 16-40px). Never reads pixels back, so it
 * remains safe for cross-origin images without CORS headers.
 */
export function drawDownscaledCover(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  targetSize: number,
): boolean {
  try {
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh || targetSize <= 0) return false;

    const srcSize = Math.min(nw, nh);
    if (srcSize <= targetSize * 2) return false;

    const sx = (nw - srcSize) / 2;
    const sy = (nh - srcSize) / 2;

    let currentSize = Math.max(targetSize, Math.floor(srcSize / 2));
    const scratch = document.createElement("canvas");
    if (!drawStep(img, sx, sy, srcSize, srcSize, scratch, currentSize)) {
      return false;
    }

    const swap = document.createElement("canvas");
    let source: HTMLCanvasElement = scratch;
    while (currentSize > targetSize * 2) {
      const nextSize = Math.max(targetSize, Math.floor(currentSize / 2));
      const target = source === scratch ? swap : scratch;
      if (!drawStep(source, 0, 0, currentSize, currentSize, target, nextSize)) {
        break;
      }
      source = target;
      currentSize = nextSize;
    }

    const ok = Boolean(
      drawStep(source, 0, 0, currentSize, currentSize, canvas, targetSize),
    );
    scratch.width = 0;
    scratch.height = 0;
    swap.width = 0;
    swap.height = 0;
    return ok;
  } catch {
    return false;
  }
}

export interface UserAvatarProps {
  user?: {
    avatarUrl?: string | null;
    displayName?: string | null;
    username?: string | null;
    email?: string | null;
  } | null;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function UserAvatar({
  user,
  size = 36,
  className = "",
  style,
}: UserAvatarProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgError, setImgError] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [downscaledKey, setDownscaledKey] = useState<string | null>(null);

  const initial = useMemo(() => {
    if (!user) return "";
    const name =
      user.displayName?.trim() ||
      user.username?.trim() ||
      user.email?.trim() ||
      "";
    return name ? name[0].toUpperCase() : "";
  }, [user]);

  const avatarUrl = user?.avatarUrl ?? null;
  // keyed by url so swapping to a new avatar after a broken one shows it again
  const hasImage = Boolean(avatarUrl && imgError !== avatarUrl);
  const isLoaded = Boolean(avatarUrl && loadedSrc === avatarUrl);
  const dpr =
    typeof window !== "undefined"
      ? Math.min(window.devicePixelRatio || 1, 3)
      : 1;
  const targetPx = Math.max(1, Math.round(size * dpr));
  const canDownscale = Boolean(
    avatarUrl && !ANIMATED_OR_VECTOR_RE.test(avatarUrl),
  );
  const currentKey = avatarUrl ? `${avatarUrl}:${targetPx}` : null;
  const isDownscaled = Boolean(
    isLoaded && canDownscale && currentKey && downscaledKey === currentKey,
  );

  useLayoutEffect(() => {
    const el = imgRef.current;
    if (avatarUrl && el && el.complete && el.naturalWidth > 0) {
      setLoadedSrc(avatarUrl);
    }
  }, [avatarUrl]);

  useLayoutEffect(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!isLoaded || !canDownscale || !currentKey || !img || !canvas) return;
    if (drawDownscaledCover(img, canvas, targetPx)) {
      setDownscaledKey((prev) => (prev === currentKey ? prev : currentKey));
    } else {
      setDownscaledKey((prev) => (prev === currentKey ? null : prev));
    }
  }, [isLoaded, canDownscale, currentKey, targetPx]);

  return (
    <div
      className={cn(
        "relative rounded-item bg-border-alpha-14 flex items-center justify-center text-text-secondary border border-border-primary/50 flex-shrink-0 overflow-hidden select-none",
        className,
      )}
      style={{ width: size, height: size, ...style }}
    >
      {hasImage ? (
        <>
          {!isLoaded ? (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 animate-pulse bg-fill-hover"
            />
          ) : null}
          <img
            ref={imgRef}
            src={avatarUrl!}
            alt={user?.displayName || user?.username || "Avatar"}
            className={cn(
              "w-full h-full object-cover transition-opacity duration-300 ease-out",
              isLoaded && !isDownscaled ? "opacity-100" : "opacity-0",
            )}
            onLoad={() => setLoadedSrc(avatarUrl)}
            onError={() => setImgError(avatarUrl)}
            draggable={false}
          />
          {canDownscale ? (
            <canvas
              ref={canvasRef}
              aria-hidden
              className={cn(
                "pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300 ease-out",
                isDownscaled ? "opacity-100" : "opacity-0",
              )}
            />
          ) : null}
        </>
      ) : initial ? (
        <span
          className="text-text-primary font-medium select-none"
          style={{ fontSize: Math.max(12, Math.floor(size * 0.42)) }}
        >
          {initial}
        </span>
      ) : (
        <FaUser size={Math.floor(size * 0.45)} />
      )}
    </div>
  );
}

export default UserAvatar;

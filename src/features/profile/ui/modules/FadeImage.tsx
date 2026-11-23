import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib";

export interface FadeImageProps {
  src?: string | null;
  alt?: string;
  className?: string;
  imgClassName?: string;
  skeletonClassName?: string;
  /** keep pulsing even when src is undefined (e.g. while an async avatar URL is resolving) */
  pending?: boolean;
}

/**
 * Image slot with a pulsing skeleton placeholder and smooth opacity fade-in on load.
 * Already-cached images flip to loaded synchronously in useLayoutEffect to avoid flicker.
 */
export function FadeImage({
  src,
  alt = "",
  className,
  imgClassName,
  skeletonClassName,
  pending = false,
}: FadeImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const hasSrc = Boolean(src && failedSrc !== src);
  const loaded = Boolean(src && loadedSrc === src);

  useLayoutEffect(() => {
    const el = imgRef.current;
    if (src && el && el.complete && el.naturalWidth > 0) {
      setLoadedSrc(src);
    }
  }, [src]);

  useEffect(() => {
    if (!src) setLoadedSrc(null);
  }, [src]);

  const showSkeleton = pending || (hasSrc && !loaded);

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-fill-strong select-none",
        className,
      )}
    >
      {showSkeleton ? (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 animate-pulse bg-fill-hover",
            skeletonClassName,
          )}
        />
      ) : null}
      {hasSrc ? (
        <img
          ref={imgRef}
          src={src!}
          alt={alt}
          draggable={false}
          onLoad={() => setLoadedSrc(src!)}
          onError={() => setFailedSrc(src!)}
          className={cn(
            "size-full object-cover transition-opacity duration-300 ease-out",
            loaded ? "opacity-100" : "opacity-0",
            imgClassName,
          )}
        />
      ) : null}
    </div>
  );
}

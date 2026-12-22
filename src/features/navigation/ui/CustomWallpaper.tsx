import { useEffect, useRef, useSyncExternalStore } from "react";
import { useMainMenuAppearanceStore } from "@/features/settings/store/customizationStore";
import {
  isWindowVisible,
  onWindowVisibilityChange,
} from "@/shared/utils/windowVisibility";

function subscribeVisibility(update: () => void) {
  const unsubscribe = onWindowVisibilityChange(update);
  document.addEventListener("visibilitychange", update);
  return () => {
    unsubscribe();
    document.removeEventListener("visibilitychange", update);
  };
}

function visible() {
  return isWindowVisible() && !document.hidden;
}

export function CustomWallpaper({
  src,
  type,
  animatedImage,
}: {
  src: string;
  type: "image" | "video";
  animatedImage: boolean;
}) {
  const { blur, dim, focusX, focusY, zoom } = useMainMenuAppearanceStore();
  const shown = useSyncExternalStore(subscribeVisibility, visible);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!video.current) return;
    if (shown) void video.current.play().catch(() => {});
    else video.current.pause();
  }, [src, type, shown]);

  const focus = focusX + "% " + focusY + "%";
  const style = {
    objectPosition: focus,
    transformOrigin: focus,
    transform: "scale(" + zoom / 100 + ")",
    filter: "blur(" + blur + "px) saturate(130%)",
  };
  const mediaClass = "absolute inset-0 h-full w-full object-cover opacity-70";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-item"
    >
      {type === "video" ? (
        <video
          ref={video}
          src={src}
          loop
          muted
          playsInline
          className={mediaClass}
          style={style}
        />
      ) : (
        (!animatedImage || shown) && (
          <img
            src={src}
            alt=""
            draggable={false}
            className={mediaClass}
            style={style}
          />
        )
      )}
      {dim > 0 && (
        <div className="absolute inset-0 bg-black" style={{ opacity: dim }} />
      )}
    </div>
  );
}

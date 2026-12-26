import { useEffect, useRef, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  useMainMenuAppearanceStore,
  type Framing,
} from "@/features/settings/store/customizationStore";
import { useWallpaperStore } from "@/features/settings/store/wallpaperStore";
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
  framing,
}: {
  src: string;
  type: "image" | "video";
  animatedImage: boolean;
  framing?: Framing;
}) {
  const appearance = useMainMenuAppearanceStore();
  const { blur, dim } = appearance;
  const focusX = framing?.focusX ?? appearance.focusX;
  const focusY = framing?.focusY ?? appearance.focusY;
  const zoom = framing?.zoom ?? appearance.zoom;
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

export function WallpaperPlaylistBackdrop() {
  const blur = useMainMenuAppearanceStore((s) => s.blur);
  const dim = useMainMenuAppearanceStore((s) => s.dim);
  const intervalSec = useMainMenuAppearanceStore((s) => s.playlistIntervalSec);
  const shuffle = useMainMenuAppearanceStore((s) => s.playlistShuffle);
  const playlist = useWallpaperStore((s) => s.playlist);
  const activeSlideIndex = useWallpaperStore((s) => s.activeSlideIndex);
  const advanceSlide = useWallpaperStore((s) => s.advanceSlide);
  const shown = useSyncExternalStore(subscribeVisibility, visible);

  useEffect(() => {
    if (!shown || playlist.length <= 1) return;
    const ms = Math.max(2, intervalSec) * 1000;
    const timer = window.setInterval(() => {
      advanceSlide(shuffle);
    }, ms);
    return () => window.clearInterval(timer);
  }, [shown, playlist.length, intervalSec, shuffle, advanceSlide]);

  const current = playlist[activeSlideIndex] ?? playlist[0];
  if (!current) return null;

  const focus = `${current.framing.focusX}% ${current.framing.focusY}%`;
  const style = {
    objectPosition: focus,
    transformOrigin: focus,
    transform: `scale(${current.framing.zoom / 100})`,
    filter: `blur(${blur}px) saturate(130%)`,
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-item"
    >
      <AnimatePresence initial={false}>
        {(!current.animatedImage || shown) && (
          <motion.img
            key={current.id}
            src={current.url}
            alt=""
            draggable={false}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.7 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 h-full w-full object-cover"
            style={style}
          />
        )}
      </AnimatePresence>
      {dim > 0 && (
        <div className="absolute inset-0 bg-black" style={{ opacity: dim }} />
      )}
    </div>
  );
}

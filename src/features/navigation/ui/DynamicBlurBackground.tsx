import { memo, useEffect, useState } from "react";
import { CustomWallpaper, WallpaperPlaylistBackdrop } from "./CustomWallpaper";
import PageCoverBackdrop from "./PageCoverBackdrop";
import { useActiveBackgroundCover } from "../hooks/useActiveBackgroundCover";
import { useMainMenuAppearanceStore } from "@/features/settings/store/customizationStore";
import { useWallpaperStore } from "@/features/settings/store/wallpaperStore";

export interface DynamicBlurBackgroundProps {
  isDark?: boolean;
}

interface ShownCover {
  src: string | null;
  crossOrigin?: "anonymous";
}

export function DynamicBlurBackground({
  isDark = true,
}: DynamicBlurBackgroundProps) {
  const { cover, pageBackdropOptions } = useActiveBackgroundCover();
  const [shown, setShown] = useState<ShownCover | null>(null);
  const blur = useMainMenuAppearanceStore((state) => state.blur);
  const dim = useMainMenuAppearanceStore((state) => state.dim);
  const wallpaperMode = useMainMenuAppearanceStore(
    (state) => state.wallpaperMode,
  );
  const wallpaperUrl = useWallpaperStore((state) => state.url);
  const wallpaperType = useWallpaperStore((state) => state.type);
  const animatedImage = useWallpaperStore((state) => state.animatedImage);
  const playlistLength = useWallpaperStore((state) => state.playlist.length);
  const loadWallpaper = useWallpaperStore((state) => state.load);

  useEffect(() => {
    void loadWallpaper();
  }, [loadWallpaper]);

  if (cover.kind === "ready") {
    if (shown?.src !== cover.src || shown.crossOrigin !== cover.crossOrigin) {
      setShown({ src: cover.src, crossOrigin: cover.crossOrigin });
    }
  } else if (cover.kind === "none" && shown && shown.src !== null) {
    setShown({ src: null });
  }

  if (wallpaperMode === "playlist" && playlistLength > 0) {
    return <WallpaperPlaylistBackdrop />;
  }

  if (wallpaperUrl && wallpaperType) {
    return (
      <CustomWallpaper
        src={wallpaperUrl}
        type={wallpaperType}
        animatedImage={animatedImage}
      />
    );
  }

  if (playlistLength > 0) {
    return <WallpaperPlaylistBackdrop />;
  }

  if (!isDark || !shown) return null;

  return (
    <PageCoverBackdrop
      coverSrc={shown.src}
      coverCrossOrigin={shown.crossOrigin}
      isDark={isDark}
      blur={pageBackdropOptions?.blur ?? blur}
      dim={pageBackdropOptions?.dim ?? dim}
    />
  );
}

export default memo(DynamicBlurBackground);

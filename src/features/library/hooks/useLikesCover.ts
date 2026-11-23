import { useTheme } from "next-themes";
import likesCover from "@/assets/likes-cover.svg";
import cachedSongsCover from "@/assets/cached-songs-cover.svg";
import localFilesCover from "@/assets/local-files-cover.svg";
import {
  buildLightCachedCoverSvg,
  buildLightLikesCoverSvg,
  buildLightLocalFilesCoverSvg,
  svgToDataUrl,
} from "../lib/likesCoverPalette";

let lightLikesCover: string | null = null;
let lightCachedCover: string | null = null;
let lightLocalCover: string | null = null;

function getLightLikesCover(): string {
  lightLikesCover ??= svgToDataUrl(buildLightLikesCoverSvg());
  return lightLikesCover;
}

function getLightCachedCover(): string {
  lightCachedCover ??= svgToDataUrl(buildLightCachedCoverSvg());
  return lightCachedCover;
}

function getLightLocalCover(): string {
  lightLocalCover ??= svgToDataUrl(buildLightLocalFilesCoverSvg());
  return lightLocalCover;
}

export function useLikesCover(): string {
  const { resolvedTheme } = useTheme();
  if (resolvedTheme === "light") return getLightLikesCover();
  return likesCover;
}

export function useCachedCover(): string {
  const { resolvedTheme } = useTheme();
  if (resolvedTheme === "light") return getLightCachedCover();
  return cachedSongsCover;
}

export function useLocalFilesCover(): string {
  const { resolvedTheme } = useTheme();
  if (resolvedTheme === "light") return getLightLocalCover();
  return localFilesCover;
}

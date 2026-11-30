import { useEffect, useState } from "react";
import { loadCoverElement } from "@/features/covers/lib/coverArt";
import { extractBannerRgb, lightBannerRgb } from "@/shared/lib/color";

/** a header fill in both themes: a deep one for dark, a pale tint of the same hue for light */
export interface BannerColors {
  dark: string;
  light: string;
}

const bannerColorCache = new Map<string, BannerColors>();

const css = (rgb: [number, number, number]) =>
  `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;

/** The cover's prevailing hue as header fills (`rgb(...)`), or null until it is read. */
export function useBannerColor(
  imageUrl: string | undefined,
): BannerColors | null {
  const [colors, setColors] = useState<BannerColors | null>(() =>
    imageUrl ? (bannerColorCache.get(imageUrl) ?? null) : null,
  );

  useEffect(() => {
    if (!imageUrl) {
      setColors(null);
      return;
    }
    const cached = bannerColorCache.get(imageUrl);
    if (cached) {
      setColors(cached);
      return;
    }
    let active = true;
    void loadCoverElement(imageUrl).then((element) => {
      if (!active || !element) return;
      const rgb = extractBannerRgb(element);
      if (!rgb) return;
      const value = { dark: css(rgb), light: css(lightBannerRgb(rgb)) };
      bannerColorCache.set(imageUrl, value);
      setColors(value);
    });
    return () => {
      active = false;
    };
  }, [imageUrl]);

  return colors;
}

export default useBannerColor;

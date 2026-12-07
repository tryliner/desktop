import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import {
  useBannerColor,
  type BannerColors,
} from "@/features/covers/hooks/useBannerColor";
import { HERO_SUBTITLE_CLASS } from "@/shared/ui/EntityHero";

/** the big name of a banner page, the same as on an artist's page */
export const BANNER_TITLE_CLASS =
  "font-roboto-flex-heading m-0 text-[48px] leading-[1.05] tracking-[-0.03em] text-text-primary line-clamp-1";

// the color stays solid behind the cover and name, then fades out into the page
const BANNER_FADE =
  "linear-gradient(to bottom, black 0%, black 55%, transparent 100%)";

const BANNER_CROSSFADE_MS = 600;

const ARTWORK_CLASS =
  "relative h-[140px] w-[140px] shrink-0 overflow-hidden rounded-[6px] bg-border-alpha-14";

/**
 * The cover's color across the banner, faded in once read. Dark theme: a deep fill darkening a
 * little toward the bottom, under light text. Light theme: a pale tint of the same hue, lightening
 * toward the bottom, so the dark name stays readable.
 */
function BannerGradient({
  colorSource,
  placeholder,
}: {
  colorSource?: string;
  placeholder?: ReactNode;
}) {
  const colors = useBannerColor(colorSource);
  const [layers, setLayers] = useState<{ id: number; colors: BannerColors }[]>(
    [],
  );
  const counter = useRef(0);

  useEffect(() => {
    if (!colors) return;
    setLayers((current) =>
      current.at(-1)?.colors === colors
        ? current
        : [...current.slice(-1), { id: (counter.current += 1), colors }],
    );
    const timer = window.setTimeout(
      () => setLayers((current) => current.slice(-1)),
      BANNER_CROSSFADE_MS + 100,
    );
    return () => window.clearTimeout(timer);
  }, [colors]);

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ maskImage: BANNER_FADE, WebkitMaskImage: BANNER_FADE }}
    >
      {layers.length === 0 && placeholder}
      {layers.map((layer) => (
        <motion.div
          key={layer.id}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: BANNER_CROSSFADE_MS / 1000, ease: "easeOut" }}
        >
          <div
            className="absolute inset-0 dark:hidden"
            style={{
              background: `linear-gradient(to bottom, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.3) 100%), ${layer.colors.light}`,
            }}
          />
          <div
            className="absolute inset-0 hidden dark:block"
            style={{
              background: `linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.4) 100%), ${layer.colors.dark}`,
            }}
          />
        </motion.div>
      ))}
    </div>
  );
}

export interface CoverBannerProps {
  /** the square cover above the name */
  artwork?: ReactNode;
  /** the image whose colors make the banner's gradient */
  colorSource?: string;
  title: ReactNode;
  byline?: ReactNode;
  subtitle?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  trailingActions?: ReactNode;
}

/** Album and playlist hero: a gradient of the cover's colors, the cover, the name and actions. */
export function CoverBanner({
  artwork,
  colorSource,
  title,
  byline,
  subtitle,
  meta,
  actions,
  trailingActions,
}: CoverBannerProps) {
  return (
    <section
      data-no-window-drag
      className="relative flex w-full min-w-0 flex-col overflow-hidden"
    >
      <BannerGradient colorSource={colorSource} />

      <div className="relative flex min-w-0 flex-col p-[24px] pb-[20px]">
        <div className="flex min-w-0 items-end gap-[20px]">
          {artwork && <div className={ARTWORK_CLASS}>{artwork}</div>}
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="min-w-0">{title}</div>
            {byline && <div className="mt-[6px] min-w-0">{byline}</div>}
            {(subtitle || meta) && (
              // the artist and the facts share one line: "Artist · 2026 · 7 tracks · 13 min";
              // a long name gives way, the facts stay whole
              <div className="mt-[8px] flex min-w-0 items-center gap-x-[6px]">
                {subtitle && <div className="min-w-0 shrink">{subtitle}</div>}
                {subtitle && meta && (
                  <span
                    aria-hidden
                    className="shrink-0 text-label text-text-secondary select-none"
                  >
                    ·
                  </span>
                )}
                {meta && <div className="shrink-0">{meta}</div>}
              </div>
            )}
          </div>
        </div>

        {(actions || trailingActions) && (
          <div className="mt-[16px] flex flex-wrap items-center justify-between gap-[12px]">
            <div className="flex items-center gap-[8px]">{actions}</div>
            <div className="flex items-center gap-[12px]">
              {trailingActions}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export interface CoverBannerSkeletonProps {
  artwork?: ReactNode;
  colorSource?: string;
  title?: string;
  subtitle?: string;
}

/** CoverBanner while the page loads; a preview fills in what is already known. */
export function CoverBannerSkeleton({
  artwork,
  colorSource,
  title,
  subtitle,
}: CoverBannerSkeletonProps = {}) {
  return (
    <div className="relative flex w-full flex-col overflow-hidden">
      <BannerGradient
        colorSource={colorSource}
        placeholder={<div className="skeleton-shimmer absolute inset-0" />}
      />

      <div className="relative flex flex-col p-[24px] pb-[20px]">
        <div className="flex min-w-0 items-end gap-[20px]">
          <div className={ARTWORK_CLASS}>
            {artwork ?? <div className="skeleton-shimmer h-full w-full" />}
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            {title ? (
              <h1 className={BANNER_TITLE_CLASS}>{title}</h1>
            ) : (
              <div className="skeleton-shimmer h-[44px] w-[40%] rounded-control" />
            )}
            <div className="mt-[8px] flex min-w-0 items-center gap-x-[10px]">
              {title && subtitle ? (
                <p className={`${HERO_SUBTITLE_CLASS} min-w-0 shrink`}>
                  {subtitle}
                </p>
              ) : (
                <div className="skeleton-shimmer h-[18px] w-[120px] shrink-0 rounded-[6px]" />
              )}
              <div className="skeleton-shimmer h-[14px] w-[160px] shrink-0 rounded-[5px]" />
            </div>
          </div>
        </div>

        <div className="mt-[16px] flex items-center justify-between gap-[12px]">
          <div className="flex items-center gap-[8px]">
            <div className="skeleton-shimmer h-[32px] w-[120px] rounded-[9px]" />
            <div className="skeleton-shimmer h-[32px] w-[52px] rounded-[9px]" />
          </div>
          <div className="flex items-center gap-[8px]">
            <div className="skeleton-shimmer h-[32px] w-[205px] rounded-[9px]" />
            <div className="skeleton-shimmer h-[32px] w-[140px] rounded-[9px]" />
            <div className="skeleton-shimmer h-[32px] w-[52px] rounded-[9px]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default CoverBanner;

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { motion } from "framer-motion";
import CoverImage from "@/features/covers/ui/CoverImage";
import { toneFromPixels } from "@/shared/lib/imageTone";

const BANNER_EASE = [0.22, 1, 0.36, 1] as const;

// the photo fades out into the page instead of ending on an edge
const BANNER_FADE =
  "linear-gradient(to bottom, black 0%, black 42%, transparent 100%)";

// scroll distance (px) over which the photo reaches full blur
const BLUR_DISTANCE = 260;
const MAX_BLUR = 14;

const luminanceCache = new Map<string, number>();

function measureBottomHalfLuminance(url: string): Promise<number> {
  const cached = luminanceCache.get(url);
  if (cached !== undefined) return Promise.resolve(cached);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = 32;
        const h = 32;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve(0.35);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        // sample the lower-left area where the title, audience and bio sit
        const { data } = ctx.getImageData(
          0,
          Math.floor(h * 0.4),
          w,
          Math.ceil(h * 0.6),
        );
        const { luminance } = toneFromPixels(data);
        luminanceCache.set(url, luminance);
        resolve(luminance);
      } catch {
        resolve(0.35);
      }
    };
    img.onerror = () => resolve(0.35);
    img.src = url;
  });
}

function useBannerLuminance(imageUrl?: string): number {
  const [luminance, setLuminance] = useState<number>(() =>
    imageUrl ? (luminanceCache.get(imageUrl) ?? 0.35) : 0.5,
  );

  useEffect(() => {
    if (!imageUrl) {
      setLuminance(0.5);
      return;
    }
    const cached = luminanceCache.get(imageUrl);
    if (cached !== undefined) {
      setLuminance(cached);
      return;
    }
    let alive = true;
    void measureBottomHalfLuminance(imageUrl).then((value) => {
      if (alive) setLuminance(value);
    });
    return () => {
      alive = false;
    };
  }, [imageUrl]);

  return luminance;
}

export interface ArtistBannerProps {
  imageUrl?: string;
  alt: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** shown at the bottom right, across from the title (the latest release) */
  aside?: ReactNode;
  /** scroll container; the photo blurs in step with its scroll position */
  scrollRef?: RefObject<HTMLElement | null>;
}

/** Artist hero: the photo across the full page width with adaptive contrast scrim for title, audience and actions. */
export default function ArtistBanner({
  imageUrl,
  alt,
  title,
  subtitle,
  actions,
  aside,
  scrollRef,
}: ArtistBannerProps) {
  const photoRef = useRef<HTMLDivElement>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const photoReady = Boolean(imageUrl && loadedUrl === imageUrl);
  const luminance = useBannerLuminance(imageUrl);
  const isBrightPhoto = luminance >= 0.55;

  useEffect(() => {
    const scroller = scrollRef?.current;
    const photo = photoRef.current;
    if (!scroller || !photo) return;
    let frame = 0;
    const apply = () => {
      frame = 0;
      const k = Math.min(Math.max(scroller.scrollTop / BLUR_DISTANCE, 0), 1);
      photo.style.filter = k > 0 ? `blur(${(k * MAX_BLUR).toFixed(2)}px)` : "";
      // a touch of scale hides the soft edges the blur pulls in
      photo.style.transform =
        k > 0 ? `scale(${(1 + k * 0.06).toFixed(3)})` : "";
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    apply();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [scrollRef, imageUrl]);

  const mix = (pct: number) =>
    `color-mix(in srgb, var(--bg-primary) ${pct}%, transparent)`;

  const lightScrim = isBrightPhoto
    ? `linear-gradient(to top, var(--bg-primary) 0%, ${mix(56)} 42%, transparent 78%)`
    : `radial-gradient(ellipse 75% 85% at 18% 82%, ${mix(72)} 0%, ${mix(28)} 52%, transparent 82%), linear-gradient(to top, var(--bg-primary) 0%, ${mix(84)} 40%, ${mix(36)} 72%, transparent 100%)`;

  const darkScrim = isBrightPhoto
    ? `radial-gradient(ellipse 75% 85% at 18% 82%, ${mix(65)} 0%, ${mix(25)} 52%, transparent 82%), linear-gradient(to top, var(--bg-primary) 0%, ${mix(68)} 44%, ${mix(20)} 76%, transparent 100%)`
    : `linear-gradient(to top, var(--bg-primary) 0%, ${mix(36)} 46%, transparent 80%)`;

  return (
    <section
      data-no-window-drag
      className="relative flex min-h-[340px] w-full min-w-0 flex-col justify-end overflow-hidden"
    >
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${imageUrl ? "" : "bg-bg-elevated"}`}
        style={{ maskImage: BANNER_FADE, WebkitMaskImage: BANNER_FADE }}
      >
        {imageUrl ? (
          <motion.div
            aria-hidden
            className="skeleton-shimmer absolute inset-0"
            initial={false}
            animate={{ opacity: photoReady ? 0 : 1 }}
            transition={{ duration: 0.4, ease: BANNER_EASE }}
          />
        ) : null}
        <motion.div
          key={imageUrl ?? "empty"}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: photoReady ? 1 : 0 }}
          transition={{ duration: 0.45, ease: BANNER_EASE }}
        >
          <div
            ref={photoRef}
            className="absolute inset-0 will-change-[filter,transform]"
          >
            {imageUrl ? (
              <CoverImage
                src={imageUrl}
                alt={alt}
                fill
                priority
                sizes="100vw"
                onLoad={() => setLoadedUrl(imageUrl)}
                className="object-cover object-center"
                draggable={false}
              />
            ) : null}
          </div>
        </motion.div>
      </div>

      {imageUrl ? (
        <>
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 dark:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: photoReady ? 1 : 0 }}
            transition={{ duration: 0.45, ease: BANNER_EASE }}
            style={{ background: lightScrim }}
          />
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 hidden dark:block"
            initial={{ opacity: 0 }}
            animate={{ opacity: photoReady ? 1 : 0 }}
            transition={{ duration: 0.45, ease: BANNER_EASE }}
            style={{ background: darkScrim }}
          />
        </>
      ) : null}

      <div className="relative flex min-w-0 items-end gap-[32px] px-[24px] pb-[20px]">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="min-w-0">{title}</div>
          {subtitle && <div className="mt-[6px] min-w-0">{subtitle}</div>}
          {actions && (
            <div className="mt-[16px] flex items-center gap-[8px]">
              {actions}
            </div>
          )}
        </div>
        {/* gives way to the title in a narrow window */}
        {aside && (
          <div className="w-[320px] shrink-0 max-lg:hidden">{aside}</div>
        )}
      </div>
    </section>
  );
}

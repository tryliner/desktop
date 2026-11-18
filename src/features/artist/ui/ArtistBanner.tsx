import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import CoverImage from "@/features/covers/ui/CoverImage";

// the photo fades out into the page instead of ending on an edge
const BANNER_FADE =
  "linear-gradient(to bottom, black 0%, black 35%, transparent 100%)";

// scroll distance (px) over which the photo reaches full blur
const BLUR_DISTANCE = 260;
const MAX_BLUR = 14;

export interface ArtistBannerProps {
  imageUrl?: string;
  alt: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** scroll container; the photo blurs in step with its scroll position */
  scrollRef?: RefObject<HTMLElement | null>;
}

/** Artist hero: the photo across the full page width with the name, audience and actions at its bottom. */
export default function ArtistBanner({
  imageUrl,
  alt,
  title,
  subtitle,
  actions,
  scrollRef,
}: ArtistBannerProps) {
  const photoRef = useRef<HTMLDivElement>(null);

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
  }, [scrollRef]);

  return (
    <section
      data-no-window-drag
      className="relative flex min-h-[340px] w-full min-w-0 flex-col justify-end overflow-hidden"
    >
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${imageUrl ? "" : "bg-bg-elevated"}`}
        style={{ maskImage: BANNER_FADE, WebkitMaskImage: BANNER_FADE }}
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
              sizes="100vw"
              className="object-cover object-center"
              draggable={false}
            />
          ) : null}
        </div>
      </div>

      <div className="relative flex min-w-0 flex-col px-[24px] pb-[20px]">
        <div className="min-w-0">{title}</div>
        {subtitle && <div className="mt-[6px] min-w-0">{subtitle}</div>}
        {actions && (
          <div className="mt-[16px] flex items-center gap-[8px]">{actions}</div>
        )}
      </div>
    </section>
  );
}

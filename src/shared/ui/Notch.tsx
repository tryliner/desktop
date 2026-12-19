import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "@/shared/lib/utils";
import { NOTCH_HEIGHT as H, notchShape, type NotchAlign } from "./notchShape";

const PAD_BOTTOM = 4;
const MASK_BLEED = 4;
const CONTENT_FADE_FROM = 0.55;
const OVERSHOOT_ROOM = 8;

export interface NotchProps {
  align: NotchAlign;
  tone?: "canvas" | "glass";
  blur?: boolean;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  progress?: number;
}

export function Notch({
  align,
  tone = "canvas",
  blur = true,
  children,
  className,
  contentClassName,
  progress = 1,
}: NotchProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentWidth, setContentWidth] = useState(0);

  useLayoutEffect(() => {
    const node = contentRef.current;
    if (!node) return;
    const update = () => setContentWidth(Math.ceil(node.offsetWidth / 2) * 2);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const { w, h, left, d, dx } = notchShape(align, contentWidth, progress);
  const contentShown = Math.min(
    1,
    Math.max(0, (progress - CONTENT_FADE_FROM) / (1 - CONTENT_FADE_FROM)),
  );
  const boxH = progress === 1 ? h : h + OVERSHOOT_ROOM;
  const maskW = w + 2 * MASK_BLEED;
  const maskH = boxH + 2 * MASK_BLEED;
  const flushBands = [
    `<rect width="${maskW}" height="${MASK_BLEED}"/>`,
    align === "end" &&
      `<rect x="${MASK_BLEED + w}" width="${MASK_BLEED}" height="${maskH}"/>`,
    align === "start" && `<rect width="${MASK_BLEED}" height="${maskH}"/>`,
  ]
    .filter(Boolean)
    .join("");
  const shapeMask = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${maskW}" height="${maskH}">${flushBands}<path transform="translate(${MASK_BLEED + dx} ${MASK_BLEED})" d="${d}"/></svg>`,
  )}")`;
  const shapeStyle: CSSProperties = {
    width: w,
    height: boxH,
    maskImage: shapeMask,
    WebkitMaskImage: shapeMask,
    maskSize: `${maskW}px ${maskH}px`,
    WebkitMaskSize: `${maskW}px ${maskH}px`,
    maskPosition: `-${MASK_BLEED}px -${MASK_BLEED}px`,
    WebkitMaskPosition: `-${MASK_BLEED}px -${MASK_BLEED}px`,
    maskRepeat: "no-repeat",
    WebkitMaskRepeat: "no-repeat",
  };

  return (
    <div
      className={cn("relative", className)}
      style={{
        width: w,
        height: H,
        visibility: progress > 0.01 ? undefined : "hidden",
      }}
    >
      {tone === "glass" && blur && (
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 backdrop-blur-[2px]"
          style={shapeStyle}
        />
      )}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-0 left-0",
          tone === "canvas" ? "bg-bg-canvas" : "bg-black/35",
        )}
        style={shapeStyle}
      />
      <div
        ref={contentRef}
        className={cn(
          "absolute top-0 flex items-center gap-[2px] text-text-primary",
          align === "center" && "px-[4px]",
          align === "end" &&
            "pr-[2px] pl-[6px] [&>button:first-child]:rounded-bl-[10px]",
          align === "start" &&
            "pr-[6px] pl-[2px] [&>button:last-child]:rounded-br-[10px]",
          contentClassName,
        )}
        style={{
          height: H - PAD_BOTTOM,
          left,
          ...(progress < 1 && {
            opacity: contentShown,
            transform: `translateY(${(contentShown - 1) * 6}px)`,
          }),
        }}
      >
        {children}
      </div>
    </div>
  );
}

export default Notch;

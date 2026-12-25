import {
  useCallback,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useIsPresent,
  useMotionValue,
} from "framer-motion";
import { cn } from "@/shared/lib";

export const MORPH_SPRING = {
  type: "spring",
  stiffness: 480,
  damping: 38,
  mass: 0.8,
} as const;

export const MORPH_FADE = { duration: 0.16, ease: "easeOut" } as const;

export interface MorphSize {
  width: number;
  height: number;
}

export function useMorphSize(ref: RefObject<HTMLElement | null>) {
  const width = useMotionValue(0);
  const height = useMotionValue(0);
  const target = useRef<MorphSize | null>(null);

  useLayoutEffect(() => {
    const paint = () => {
      const el = ref.current;
      if (!el || !target.current) return;
      el.style.width = `${width.get()}px`;
      el.style.height = `${height.get()}px`;
    };
    paint();
    const stopWidth = width.on("change", paint);
    const stopHeight = height.on("change", paint);
    return () => {
      stopWidth();
      stopHeight();
    };
  }, [ref, width, height]);

  const isMorphing = useCallback(
    () => width.isAnimating() || height.isAnimating(),
    [width, height],
  );

  const resize = useCallback(
    (next: MorphSize, instant = false) => {
      const previous = target.current;
      if (
        previous?.width === next.width &&
        previous.height === next.height &&
        !instant
      ) {
        return;
      }
      target.current = next;
      if (!previous || instant) {
        width.jump(next.width);
        height.jump(next.height);
        if (ref.current) {
          ref.current.style.width = `${next.width}px`;
          ref.current.style.height = `${next.height}px`;
        }
        return;
      }
      animate(width, next.width, MORPH_SPRING);
      animate(height, next.height, MORPH_SPRING);
    },
    [ref, width, height],
  );

  return { resize, isMorphing };
}

export function MorphLayer({
  onSize,
  className,
  style,
  children,
}: {
  onSize: (size: MorphSize) => void;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const present = useIsPresent();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !present) return;
    const measure = () =>
      onSize({ width: el.offsetWidth, height: el.offsetHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [present, onSize]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={MORPH_FADE}
      inert={!present}
      className={cn("absolute top-0 left-0", className)}
      style={style}
    >
      {children}
    </motion.div>
  );
}

export function MorphHeight({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { resize } = useMorphSize(ref);
  const handleSize = useCallback(
    (size: MorphSize) => resize({ width: 0, height: size.height }),
    [resize],
  );

  return (
    <div
      ref={ref}
      className={cn("relative !w-full shrink-0 overflow-hidden", className)}
    >
      <AnimatePresence initial={false}>
        <MorphLayer key={id} onSize={handleSize} className="w-full">
          {children}
        </MorphLayer>
      </AnimatePresence>
    </div>
  );
}

export function MorphLabel({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence initial={false}>
      <motion.span
        key={id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={MORPH_FADE}
        className={cn(
          "absolute inset-0 flex items-center justify-center gap-[8px] whitespace-nowrap tabular-nums",
          className,
        )}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  );
}

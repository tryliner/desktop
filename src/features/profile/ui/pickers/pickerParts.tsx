import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CloseCircleFill, SearchLine } from "@mingcute/react";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { useScrollFade } from "@/shared/hooks";
import { cn } from "@/shared/lib";

const EASE = [0.22, 1, 0.36, 1] as const;
/** quick and settled, no bounce: what every picker motion uses */
export const PICKER_SPRING = {
  type: "spring",
  stiffness: 520,
  damping: 40,
  mass: 0.8,
} as const;

/** the dialog's own entrance (`Dialog`, 0.2 s) and a margin: the size springs only after it */
const OPEN_SETTLE_MS = 320;

/**
 * Cross-fades its content when `swapKey` changes (loading → the list, the list → empty): the
 * new one comes in while the old one leaves, nothing waits. The leaving one is taken out of the
 * layout at once (`popLayout`), so the size follows the new content from the first frame.
 */
export function FadeSwap({
  swapKey,
  children,
  className,
  scrollFade = false,
}: {
  swapKey: string;
  children: ReactNode;
  className?: string;
  /** a scrolling list: its edges fade out where there is more to scroll (useScrollFade) */
  scrollFade?: boolean;
}) {
  const fade = useScrollFade<HTMLDivElement>();
  return (
    <div className="relative flex flex-1 flex-col">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.div
          key={swapKey}
          // the step coming in takes the fade; the one leaving never hands it back (null)
          ref={
            scrollFade
              ? (node: HTMLDivElement | null) => {
                  if (node) fade.attach(node);
                }
              : undefined
          }
          onScroll={scrollFade ? fade.onScroll : undefined}
          style={scrollFade ? fade.style : undefined}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.2, ease: EASE } }}
          exit={{ opacity: 0, transition: { duration: 0.12, ease: "easeOut" } }}
          // grow, not flex-1: a basis of 0% in the dialog's column (no set height) falls back to
          // the content, which ignored a list's own height and pushed the buttons out unscrolled
          className={cn("grow", className)}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/**
 * A step of a picker: the new one springs in from the side it comes from while the old one
 * slips out the other way; `direction` 1 goes forward (the song → its lines), -1 back. The old
 * step leaves the layout at once (`popLayout`), so the dialog resizes together with the slide,
 * not after it.
 */
export function StepSwap({
  stepKey,
  direction,
  children,
  className,
}: {
  stepKey: string;
  direction: 1 | -1;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="relative min-h-0">
      <AnimatePresence initial={false} custom={direction} mode="popLayout">
        <motion.div
          key={stepKey}
          custom={direction}
          variants={{
            enter: (d: number) => ({ opacity: 0, x: 28 * d }),
            center: {
              opacity: 1,
              x: 0,
              transition: { ...PICKER_SPRING, opacity: { duration: 0.18 } },
            },
            exit: (d: number) => ({
              opacity: 0,
              x: -20 * d,
              transition: { duration: 0.14, ease: "easeIn" },
            }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          className={cn(className, "min-w-0")}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/**
 * The dialog's content with its height following the content on a spring, so a part that comes or
 * goes (the chosen song, a search, a longer hint) resizes the dialog smoothly instead of jumping.
 * It holds the dialog's padding, so a sliding step is clipped at the dialog's edges.
 */
export function AutoHeight({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useLayoutEffect(() => {
    const node = inner.current;
    if (!node) return;
    // the exact (fractional) layout height; `offsetHeight` rounds, and the half pixel it drops
    // made the centred dialog settle a little lower once the spring caught up; the observer
    // reports the exact one right after `observe`
    let size = node.offsetHeight;
    let armed = false;
    const observer = new ResizeObserver(([entry]) => {
      size = entry?.borderBoxSize?.[0]?.blockSize ?? node.offsetHeight;
      if (armed) setHeight(size);
    });
    observer.observe(node);
    // while the dialog opens, the box simply follows its content (`auto`); after that it pins the
    // height it has, which looks the same, and springs from there on every change
    const timer = setTimeout(() => {
      armed = true;
      setHeight(size);
    }, OPEN_SETTLE_MS);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  return (
    <motion.div
      initial={false}
      animate={{ height }}
      transition={PICKER_SPRING}
      className="min-h-0 shrink-0 overflow-hidden"
    >
      <div ref={inner} className={cn("p-4", className)}>
        {children}
      </div>
    </motion.div>
  );
}

/**
 * The pickers' search: a borderless plate like the fields of the profile editor; hovering and
 * focus only deepen the fill. A clear button shows once something is typed.
 */
export function SearchField({
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  // not `autoFocus`: focusing scrolls the dialog's clipped boxes while it is still animating in,
  // and the content jerks once it settles
  useEffect(() => {
    if (autoFocus) input.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  return (
    <label className="group flex h-10 shrink-0 cursor-text items-center gap-2 rounded-item bg-fill px-3 transition-colors duration-150 hover:bg-fill-hover focus-within:bg-fill-strong">
      <SearchLine
        size={16}
        className="shrink-0 text-text-tertiary transition-colors duration-150 group-focus-within:text-text-primary"
      />
      <input
        ref={input}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        spellCheck={false}
        className="w-full min-w-0 border-0 bg-transparent p-0 text-label font-[500] text-text-primary outline-none placeholder:font-[400] placeholder:text-text-tertiary"
      />
      <AnimatePresence initial={false}>
        {value ? (
          <motion.button
            key="clear"
            type="button"
            aria-label={t("common.clear_recent")}
            onClick={() => onChange("")}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.14, ease: EASE }}
            className="-mr-1 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-text-tertiary transition-colors duration-150 hover:text-text-primary"
          >
            <CloseCircleFill size={16} />
          </motion.button>
        ) : null}
      </AnimatePresence>
    </label>
  );
}

/** a square cover, or a tinted tile with the icon when there is none */
export function Cover({
  url,
  icon,
  size = 44,
}: {
  url: string | null | undefined;
  icon: ReactNode;
  size?: number;
}) {
  return url ? (
    <img
      src={url}
      alt=""
      draggable={false}
      className="shrink-0 rounded-control object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className="flex shrink-0 items-center justify-center rounded-control bg-fill text-text-tertiary"
      style={{ width: size, height: size }}
    >
      {icon}
    </span>
  );
}

/** one row of a picker list: a cover, two lines of text and something at the end */
export function PickerRow({
  cover,
  title,
  subtitle,
  trailing,
  selected,
  disabled,
  onClick,
}: {
  cover: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  trailing?: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group flex w-full shrink-0 cursor-pointer items-center gap-3 rounded-item border-0 p-1.5 pr-3 text-left transition-[background-color,transform,opacity] duration-150 enabled:active:scale-[0.985] disabled:cursor-default",
        selected ? "bg-fill-strong" : "bg-transparent enabled:hover:bg-fill",
        disabled && "opacity-45",
      )}
    >
      {cover}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
        <span className="truncate text-label font-[600] text-text-primary">
          {title}
        </span>
        <span className="truncate text-caption font-[500] text-text-secondary">
          {subtitle}
        </span>
      </span>
      {trailing}
    </button>
  );
}

/** a small caption over a part of a list */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <span className="shrink-0 px-1.5 pt-0.5 pb-1 text-caption font-[600] text-text-tertiary">
      {children}
    </span>
  );
}

/** how long a load runs before the grey rows show: a quick answer goes straight to the list */
const SKELETON_DELAY_MS = 220;

/** grey rows standing in for a list that is loading, faded in only if the load takes a while */
export function SkeletonRows({
  count = 5,
  cover = true,
}: {
  count?: number;
  cover?: boolean;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), SKELETON_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div
      aria-hidden
      className={cn(
        "flex flex-col gap-1 transition-opacity duration-200",
        shown ? "opacity-100" : "opacity-0",
      )}
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex shrink-0 animate-pulse items-center gap-3 p-1.5"
          style={{ animationDelay: `${index * 80}ms` }}
        >
          {cover ? (
            <span className="size-11 shrink-0 rounded-control bg-fill" />
          ) : null}
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span
              className="h-3 rounded-full bg-fill"
              style={{ width: `${70 - ((index * 13) % 30)}%` }}
            />
            {cover ? (
              <span
                className="h-2.5 rounded-full bg-fill-subtle"
                style={{ width: `${40 - ((index * 7) % 15)}%` }}
              />
            ) : null}
          </span>
        </div>
      ))}
    </div>
  );
}

/** an empty or failed list: an icon in a soft circle and one line under it */
export function PickerNote({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="m-auto flex flex-col items-center gap-2.5 py-8 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-fill text-text-tertiary">
        {icon}
      </span>
      <p className="m-0 max-w-[240px] text-body font-[500] text-text-tertiary">
        {text}
      </p>
    </div>
  );
}

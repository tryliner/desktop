import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/shared/lib";
import { SMOOTH_EASE } from "./StorageOverview";

const DISARM_AFTER_MS = 3000;

export function Tile({
  children,
  danger = false,
}: {
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <span
      className={cn(
        "flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-control",
        danger
          ? "bg-[#ff3b30]/[0.12] text-[#ff3b30] dark:text-[#ff453a]"
          : "bg-fill text-text-secondary",
      )}
    >
      {children}
    </span>
  );
}

export function TileRow({
  tile,
  title,
  description,
  control,
}: {
  tile: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  control?: ReactNode;
}) {
  return (
    <div className="flex min-h-[52px] items-center gap-[14px] px-[16px] py-[10px]">
      {tile}
      <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span className="flex min-w-0 items-center gap-[6px] text-label font-[500] leading-[18px] tracking-[-0.005em] text-text-primary">
          {title}
        </span>
        {description ? (
          <RollText
            value={description}
            className="truncate text-caption leading-[17px] text-text-tertiary"
          />
        ) : null}
      </div>
      {control ? <div className="shrink-0">{control}</div> : null}
    </div>
  );
}

export const ROLL_EASE = [0.22, 1, 0.36, 1] as const;

function rollKey(value: ReactNode): string | null {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  return null;
}

export function RollText({
  value,
  className,
}: {
  value: ReactNode;
  className?: string;
}) {
  const key = rollKey(value);
  if (key === null) return <span className={className}>{value}</span>;
  return (
    <span className={cn("relative grid overflow-hidden", className)}>
      <AnimatePresence initial={false}>
        <motion.span
          key={key}
          className="col-start-1 row-start-1 min-w-0 truncate"
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={{
            y: "-100%",
            opacity: 0,
            transition: {
              duration: 0.28,
              ease: ROLL_EASE,
              opacity: { duration: 0.12 },
            },
          }}
          transition={{ duration: 0.28, ease: ROLL_EASE }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function PlainPill({
  label,
  icon,
  onClick,
  disabled = false,
}: {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const active = hovered && !disabled;
  const [roll, setRoll] = useState({ active, key: 0 });
  if (roll.active !== active) setRoll({ active, key: roll.key + 1 });

  const withIcon = (
    <span className="flex items-center gap-[5px]">
      {icon}
      {label}
    </span>
  );
  const shown = active && icon ? withIcon : label;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      className={cn(
        "grid h-[30px] shrink-0 cursor-pointer place-items-center overflow-hidden whitespace-nowrap rounded-full border-0 px-[12px] text-body font-[500] transition-colors duration-300 disabled:cursor-default disabled:opacity-50",
        active
          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          : "bg-fill text-text-secondary",
      )}
    >
      <span aria-hidden className="invisible col-start-1 row-start-1">
        {label}
      </span>
      {icon ? (
        <span aria-hidden className="invisible col-start-1 row-start-1">
          {withIcon}
        </span>
      ) : null}
      <AnimatePresence initial={false}>
        <motion.span
          key={roll.key}
          className="col-start-1 row-start-1"
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={{
            y: "-100%",
            opacity: 0,
            transition: {
              duration: 0.28,
              ease: ROLL_EASE,
              opacity: { duration: 0.12 },
            },
          }}
          transition={{ duration: 0.28, ease: ROLL_EASE }}
        >
          {shown}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

const ICON_SIZE = 28;
const PADDING_LEFT = 10;
const PADDING_RIGHT = 4;

export function ExpandingAction({
  icon,
  label,
  confirmLabel,
  onConfirm,
  disabled = false,
}: {
  icon: ReactNode;
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const [armed, setArmed] = useState(false);
  const labelRef = useRef<HTMLSpanElement>(null);
  const confirmRef = useRef<HTMLSpanElement>(null);
  const [widths, setWidths] = useState({ label: 0, confirm: 0 });
  const shown = armed ? confirmLabel : label;
  const open = hovered || armed;

  useLayoutEffect(() => {
    setWidths({
      label: labelRef.current ? Math.ceil(labelRef.current.offsetWidth) : 0,
      confirm: confirmRef.current
        ? Math.ceil(confirmRef.current.offsetWidth)
        : 0,
    });
  }, [label, confirmLabel]);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), DISARM_AFTER_MS);
    return () => clearTimeout(timer);
  }, [armed]);

  // Never shrink when transitioning from hover -> armed, otherwise the left edge
  // retreats from under the cursor and fires pointerleave, immediately disarming.
  const textWidth = armed
    ? Math.max(widths.label, widths.confirm)
    : widths.label;

  const width = open
    ? PADDING_LEFT + textWidth + ICON_SIZE + PADDING_RIGHT
    : ICON_SIZE + PADDING_RIGHT;

  return (
    <motion.button
      type="button"
      aria-label={shown}
      disabled={disabled}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => {
        setHovered(false);
        setArmed(false);
      }}
      onFocus={() => setHovered(true)}
      onBlur={() => {
        setHovered(false);
        setArmed(false);
      }}
      onClick={() => {
        setHovered(true);
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        onConfirm();
      }}
      initial={false}
      animate={{ width }}
      transition={{ duration: 0.4, ease: SMOOTH_EASE }}
      className={cn(
        "relative flex h-[28px] shrink-0 cursor-pointer items-center justify-end overflow-hidden rounded-full border-0 text-caption font-[500] select-none transition-colors duration-300 disabled:cursor-default disabled:opacity-50",
        armed
          ? "bg-[#ff3b30] text-white dark:bg-[#ff453a]"
          : open
            ? "bg-fill text-text-primary"
            : "bg-transparent text-text-tertiary",
      )}
      style={{
        paddingLeft: open ? PADDING_LEFT : 0,
        paddingRight: PADDING_RIGHT,
      }}
    >
      <span
        ref={labelRef}
        aria-hidden
        className="pointer-events-none invisible absolute whitespace-nowrap"
      >
        {label}
      </span>
      <span
        ref={confirmRef}
        aria-hidden
        className="pointer-events-none invisible absolute whitespace-nowrap"
      >
        {confirmLabel}
      </span>
      <AnimatePresence initial={false} mode="popLayout">
        {open ? (
          <motion.span
            key={shown}
            className="pointer-events-none flex-1 whitespace-nowrap text-center"
            initial={{ x: 8, opacity: 0, filter: "blur(3px)" }}
            animate={{ x: 0, opacity: 1, filter: "blur(0px)" }}
            exit={{ x: 8, opacity: 0, filter: "blur(3px)" }}
            transition={{ duration: 0.3, ease: SMOOTH_EASE }}
          >
            {shown}
          </motion.span>
        ) : null}
      </AnimatePresence>
      <span
        className="pointer-events-none flex shrink-0 items-center justify-center"
        style={{ width: ICON_SIZE, height: ICON_SIZE }}
      >
        {icon}
      </span>
    </motion.button>
  );
}

export function AccountCaption({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "muted" | "danger";
}) {
  return (
    <p
      className={cn(
        "m-0 px-[2px] text-caption leading-[17px]",
        tone === "danger"
          ? "text-[#ff3b30] dark:text-[#ff453a]"
          : "text-text-tertiary",
      )}
    >
      {children}
    </p>
  );
}

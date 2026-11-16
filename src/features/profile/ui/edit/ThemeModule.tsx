import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckLine, ForbidCircleLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { showToast } from "@/shared/ui";
import {
  DEFAULT_THEME,
  THEME_PRESETS,
  themeGradient,
} from "../../lib/profileTheme";
import type { ProfileTheme } from "../../model/types";
import { ModuleCard } from "../modules/ModuleCard";
import ColorPicker from "./ColorPicker";

const EASE = [0.22, 1, 0.36, 1] as const;

/** every preset colour once, for the quick row in the picker */
const PICKER_SWATCHES = [
  ...new Set(THEME_PRESETS.flatMap((t) => [t.primary, t.accent])),
].slice(0, 16);

interface ThemeModuleProps {
  theme: ProfileTheme | null;
  onChange: (theme: ProfileTheme | null) => void;
  /** needs Plus: picking a colour only explains why; clearing still works */
  locked?: boolean;
}

function sameTheme(a: ProfileTheme | null, b: ProfileTheme | null) {
  if (!a || !b) return a === b;
  return (
    a.primary.toLowerCase() === b.primary.toLowerCase() &&
    a.accent.toLowerCase() === b.accent.toLowerCase()
  );
}

/** discord-style profile colours: presets plus a custom primary / accent pair */
export default function ThemeModule({
  theme,
  onChange,
  locked = false,
}: ThemeModuleProps) {
  const { t } = useTranslation();
  const base = theme ?? DEFAULT_THEME;
  const explainPlus = () => showToast(t("profile.edit.theme_plus"), "info");
  const pick = (next: ProfileTheme | null) => {
    if (next && locked) explainPlus();
    else onChange(next);
  };

  return (
    <ModuleCard
      title={t("profile.edit.theme")}
      action={
        locked ? (
          <span className="rounded-[5px] bg-btn-primary-bg px-1.5 text-[11px] leading-[18px] font-[700] tracking-[0.04em] text-btn-primary-text uppercase">
            Plus
          </span>
        ) : null
      }
    >
      <div className="grid grid-cols-9 gap-1.5">
        <Swatch
          label={t("profile.edit.theme_none")}
          active={theme === null}
          onClick={() => pick(null)}
          className={cn(
            theme === null
              ? "bg-fill-strong text-text-primary"
              : "bg-fill text-text-tertiary hover:bg-fill-hover hover:text-text-secondary",
          )}
        >
          <ForbidCircleLine size={18} />
        </Swatch>
        {THEME_PRESETS.map((preset) => (
          <Swatch
            key={`${preset.primary}-${preset.accent}`}
            label={`${preset.primary} → ${preset.accent}`}
            active={sameTheme(theme, preset)}
            onClick={() => pick(preset)}
            className="hover:brightness-110"
            style={{ background: themeGradient(preset) }}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <ColorPlate
          label={t("profile.edit.theme_primary")}
          value={base.primary}
          onLocked={locked ? explainPlus : undefined}
          onChange={(primary) => pick({ ...base, primary })}
        />
        <ColorPlate
          label={t("profile.edit.theme_accent")}
          value={base.accent}
          onLocked={locked ? explainPlus : undefined}
          onChange={(accent) => pick({ ...base, accent })}
        />
      </div>
    </ModuleCard>
  );
}

interface SwatchProps {
  label: string;
  active: boolean;
  onClick: () => void;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

function Swatch({
  label,
  active,
  onClick,
  className,
  style,
  children,
}: SwatchProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={cn(
        "relative flex aspect-square w-full cursor-pointer items-center justify-center rounded-full border-0 p-0 transition-[filter,background-color,color,opacity] duration-150 active:opacity-80",
        className,
      )}
      style={style}
    >
      {children}
      <AnimatePresence>
        {active && !children ? (
          <motion.span
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
            className="flex size-[60%] items-center justify-center rounded-full bg-black/35 text-white"
          >
            <CheckLine size={12} />
          </motion.span>
        ) : null}
      </AnimatePresence>
    </button>
  );
}

interface ColorPlateProps {
  label: string;
  value: string;
  /** set when the theme needs Plus: the plate explains instead of opening the picker */
  onLocked?: () => void;
  onChange: (value: string) => void;
}

/** a filled plate with the colour chip; opens the picker under itself */
function ColorPlate({ label, value, onLocked, onChange }: ColorPlateProps) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        aria-expanded={open}
        onClick={() => (onLocked ? onLocked() : setOpen((prev) => !prev))}
        className={cn(
          "flex h-11 min-w-0 cursor-pointer items-center gap-2.5 rounded-item border-0 p-1.5 pr-3 text-left transition-colors duration-150",
          open ? "bg-fill-strong" : "bg-fill hover:bg-fill-hover",
        )}
      >
        <span
          className="size-8 shrink-0 rounded-control transition-colors duration-200"
          style={{ backgroundColor: value }}
        />
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-caption text-text-secondary">
            {label}
          </span>
          <span className="truncate font-mono text-label font-[600] text-text-primary uppercase">
            {value}
          </span>
        </span>
      </button>
      <ColorPicker
        open={open}
        anchorRef={anchorRef}
        value={value}
        swatches={PICKER_SWATCHES}
        onChange={onChange}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

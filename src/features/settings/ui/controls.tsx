import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getTranslationsForAllLocales } from "@/languages";
import { cn } from "@/shared/lib/utils";
import { PANEL_FILL_CLASS } from "@/shared/ui";

const rowSurface = "px-[16px]";
const SETTLE_MS = 1200;

function useChangeVersion(value: string | undefined): number {
  const mountedAt = useRef(Date.now());
  const previous = useRef(value);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    if (Date.now() - mountedAt.current > SETTLE_MS) setVersion((v) => v + 1);
  }, [value]);
  return version;
}

interface SearchableProps {
  title: string;
  description?: string;
  titleKey?: string;
  descKey?: string;
  searchQuery?: string;
}

function matchesSearch({
  title,
  description,
  titleKey,
  descKey,
  searchQuery,
}: SearchableProps) {
  const q = searchQuery?.toLowerCase().trim();
  if (!q) return true;
  const texts = [title, description ?? ""];
  if (titleKey) texts.push(...getTranslationsForAllLocales(titleKey));
  if (descKey) texts.push(...getTranslationsForAllLocales(descKey));
  return texts.some((text) => text.toLowerCase().includes(q));
}

function RowText({ title, description }: SearchableProps) {
  const version = useChangeVersion(description);
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
      <span className="text-pretty text-text-primary text-label font-[500] leading-[18px] tracking-[-0.005em]">
        {title}
      </span>
      {description ? (
        <span className="relative block max-w-[420px] text-pretty text-text-tertiary text-caption leading-[17px]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={version}
              className="block"
              initial={{ y: 30, opacity: 0, filter: "blur(3px)" }}
              animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
              exit={{ y: -12, opacity: 0, filter: "blur(4px)" }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              {description}
            </motion.span>
          </AnimatePresence>
        </span>
      ) : null}
    </div>
  );
}

interface SettingRowProps extends SearchableProps {
  control?: ReactNode;
  icon?: ReactNode;
  explained?: boolean;
  children?: ReactNode;
}

export function SettingRow({
  control,
  icon,
  children,
  ...text
}: SettingRowProps) {
  if (!matchesSearch(text)) return null;

  const row = (
    <div
      className={cn(
        rowSurface,
        "flex min-h-[52px] items-center justify-between gap-[14px] py-[10px]",
      )}
    >
      {icon ? (
        <span className="flex shrink-0 self-start pt-[1px] text-text-tertiary [&_svg]:h-[18px] [&_svg]:w-[18px]">
          {icon}
        </span>
      ) : null}
      <RowText {...text} />
      {control ? <div className="shrink-0">{control}</div> : null}
    </div>
  );
  if (!children) return row;
  return (
    <div className="flex flex-col">
      {row}
      {children}
    </div>
  );
}

interface SettingBlockProps extends SearchableProps {
  children: ReactNode;
}

export function SettingBlock({ children, ...text }: SettingBlockProps) {
  if (!matchesSearch(text)) return null;

  return (
    <div className={cn(rowSurface, "flex flex-col gap-[12px] py-[10px]")}>
      <RowText {...text} />
      {children}
    </div>
  );
}

export function SettingSection({
  label,
  action,
  children,
}: {
  label?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col [&:has(>[data-settings-card]>div:empty)]:hidden">
      {label ? (
        <div className="flex items-center justify-between gap-[12px] px-[2px] pb-[8px]">
          <h4 className="m-0 text-text-primary text-label font-[600] leading-[20px] tracking-[-0.005em]">
            {label}
          </h4>
          {action ? (
            <div className="mr-[4px] flex shrink-0">{action}</div>
          ) : null}
        </div>
      ) : null}
      <div data-settings-card className={cn(PANEL_FILL_CLASS, "py-[4px]")}>
        <div className="flex flex-col">{children}</div>
      </div>
    </section>
  );
}

export { SegmentedControl } from "@/shared/ui";

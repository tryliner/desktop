import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MicFill, MicLine, Refresh1Line } from "@mingcute/react";
import { usePlayerStore } from "../store/playerStore";
import { playerEngine } from "../engine/playerEngine";
import {
  DEFAULT_VOCAL_REMOVER_LEVEL,
  VOCAL_REMOVER_EPSILON,
  isVocalRemoverActive,
} from "../engine/vocalRemover";
import { Slider, ToggleSwitch } from "@/shared/ui";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";

export function KaraokeNotchControl() {
  const { t } = useTranslation();
  const vocalRemoverEnabled = usePlayerStore((s) => s.vocalRemoverEnabled);
  const vocalRemoverLevel = usePlayerStore((s) => s.vocalRemoverLevel);
  const vocalRemoverMode = usePlayerStore((s) => s.vocalRemoverMode);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const active = isVocalRemoverActive(vocalRemoverEnabled, vocalRemoverLevel);
  const percent = Math.round(vocalRemoverLevel * 100);
  const isCustomLevel =
    Math.abs(vocalRemoverLevel - DEFAULT_VOCAL_REMOVER_LEVEL) >
    VOCAL_REMOVER_EPSILON;
  const isIsolate = vocalRemoverMode === "isolate";

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleToggle = (enabled: boolean) => {
    if (enabled && vocalRemoverLevel <= VOCAL_REMOVER_EPSILON) {
      playerEngine.setVocalRemoverLevel(DEFAULT_VOCAL_REMOVER_LEVEL);
    }
    playerEngine.setVocalRemoverEnabled(enabled);
  };

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center pointer-events-auto select-none"
    >
      <button
        type="button"
        data-no-window-drag
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={t("player.karaoke.title")}
        aria-expanded={open}
        aria-pressed={active}
        title={t("player.karaoke.title")}
        className={cn(
          "flex h-[26px] min-h-[26px] max-h-[26px] cursor-pointer items-center justify-center gap-[4px] rounded-control border-none bg-transparent transition-all active:scale-95 hover:bg-white/10",
          active
            ? "px-[6px] text-white font-[600]"
            : "w-[26px] min-w-[26px] text-white/70 hover:text-white",
          open && "bg-white/10 text-white",
        )}
      >
        {active ? (
          <MicFill size={13} className="shrink-0 text-accent-brand" />
        ) : (
          <MicLine size={14} className="shrink-0" />
        )}
        {active && (
          <span className="font-mono text-caption tabular-nums">
            {percent}%
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="absolute top-full right-0 z-50 mt-[6px] flex w-[272px] flex-col gap-[10px] rounded-item bg-black/80 p-[12px] text-white backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between gap-[8px]">
              <div className="flex items-center gap-[6px]">
                <MicFill
                  size={14}
                  className={active ? "text-accent-brand" : "text-white"}
                />
                <span className="text-caption font-[600] text-white">
                  {t("player.karaoke.title")}
                </span>
              </div>
              <ToggleSwitch
                checked={vocalRemoverEnabled}
                onChange={handleToggle}
                ariaLabel={t("player.karaoke.toggle")}
              />
            </div>

            <div
              role="group"
              aria-label={t("player.karaoke.title")}
              className="grid grid-cols-2 gap-[4px] rounded-control bg-white/10 p-[3px]"
            >
              {(["remove", "isolate"] as const).map((mode) => {
                const selected = vocalRemoverMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => playerEngine.setVocalRemoverMode(mode)}
                    className={cn(
                      "cursor-pointer rounded-[6px] border-none px-[8px] py-[4px] text-[11px] font-[500] transition-colors",
                      selected
                        ? "bg-white/20 text-white"
                        : "bg-transparent text-white/65 hover:text-white",
                    )}
                  >
                    {t(
                      mode === "remove"
                        ? "player.karaoke.mode_remove"
                        : "player.karaoke.mode_isolate",
                    )}
                  </button>
                );
              })}
            </div>

            <p className="m-0 text-[11px] leading-[1.35] text-white/60">
              {t(
                isIsolate
                  ? "player.karaoke.isolate_hint"
                  : "player.karaoke.hint",
              )}
            </p>

            <div className="flex flex-col gap-[4px]">
              <div className="flex items-center justify-between gap-[8px]">
                <span className="text-caption font-[500] text-white/80">
                  {t(
                    isIsolate
                      ? "player.karaoke.isolation"
                      : "player.karaoke.reduction",
                  )}
                </span>
                <div className="flex items-center gap-[6px]">
                  {vocalRemoverEnabled && isCustomLevel && (
                    <button
                      type="button"
                      onClick={() =>
                        playerEngine.setVocalRemoverLevel(
                          DEFAULT_VOCAL_REMOVER_LEVEL,
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-[4px] rounded-control border-none bg-transparent px-[6px] py-[2px] text-[11px] font-[500] text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <Refresh1Line size={11} />
                      <span>{t("player.reset")}</span>
                    </button>
                  )}
                  <span className="font-mono text-caption font-[600] tabular-nums text-white">
                    {percent}%
                  </span>
                </div>
              </div>

              <Slider
                value={percent}
                min={0}
                max={100}
                step={1}
                showValue={false}
                disabled={!vocalRemoverEnabled}
                ariaLabel={t(
                  isIsolate
                    ? "player.karaoke.isolation"
                    : "player.karaoke.reduction",
                )}
                onChange={(val) => playerEngine.setVocalRemoverLevel(val / 100)}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

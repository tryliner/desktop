import { useEffect, useRef } from "react";
import type { TapEvent, TapSyncMode } from "@/features/lyrics";
import { playerEngine } from "../engine/playerEngine";
import { useTranslation } from "@/languages";

const KEY_CLASS =
  "inline-flex h-[16px] min-w-[18px] items-center justify-center rounded-[4px] bg-fill-hover px-[4px] font-mono text-[10px] text-text-secondary";

export function TapSyncKeys({ mode }: { mode: TapSyncMode }) {
  const { t } = useTranslation();
  const keys: [string, string][] = [
    [
      "Space",
      t(
        mode === "line"
          ? "player.tap_sync.key_line"
          : "player.tap_sync.key_word",
      ),
    ],
    ["P", t("player.tap_sync.key_pause")],
    ["⌫", t("player.tap_sync.undo")],
    ["Enter", t("player.tap_sync.key_play")],
  ];

  return (
    <div className="flex flex-wrap items-center gap-x-[10px] gap-y-[4px] text-[10px] text-text-tertiary">
      {keys.map(([key, label]) => (
        <span key={key} className="inline-flex items-center gap-[4px]">
          <kbd className={KEY_CLASS}>{key}</kbd>
          {label}
        </span>
      ))}
    </div>
  );
}

interface TapSyncHandlers {
  stamp: (kind: TapEvent["kind"]) => void;
  undo: () => void;
}

export function useTapSyncKeys(handlers: TapSyncHandlers): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const h = handlersRef.current;
      if (e.code === "Space" || e.key === "ArrowDown") {
        e.preventDefault();
        if (!e.repeat) h.stamp("unit");
      } else if (e.key === "p" || e.key === "P") {
        e.preventDefault();
        if (!e.repeat) h.stamp("pause");
      } else if (e.key === "Backspace" || e.key === "z" || e.key === "Z") {
        e.preventDefault();
        h.undo();
      } else if (e.key === "Enter") {
        e.preventDefault();
        playerEngine.togglePlayPause();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}

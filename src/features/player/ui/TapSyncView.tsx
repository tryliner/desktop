import { useMemo, useState } from "react";
import { Back2Line, Music2Line, PauseLine, PlayLine } from "@mingcute/react";
import {
  addTapEvent,
  buildTapLrc,
  formatLrcTime,
  nextTapPosition,
  splitTapLines,
  tapUnitCount,
  type TapEvent,
  type TapSyncMode,
} from "@/features/lyrics";
import { Button, SegmentedControl } from "@/shared/ui";
import { useTranslation } from "@/languages";
import { usePlayerStore } from "../store/playerStore";
import { playerEngine } from "../engine/playerEngine";
import { TapSyncKeys, useTapSyncKeys } from "./TapSyncKeys";
import { TapSyncLines } from "./TapSyncLines";

interface TapSyncViewProps {
  text: string;
  onFinish: (lrc: string) => void;
  onCancel: () => void;
}

const REWIND_ON_UNDO_MS = 2_000;

export function TapSyncView({ text, onFinish, onCancel }: TapSyncViewProps) {
  const { t } = useTranslation();
  const lines = useMemo(() => splitTapLines(text), [text]);
  const [mode, setMode] = useState<TapSyncMode>("line");
  const [events, setEvents] = useState<TapEvent[]>([]);
  const isPlaying = usePlayerStore((s) => s.status === "playing");
  const positionMs = usePlayerStore((s) => s.positionMs);

  const next = nextTapPosition(lines, mode, events);
  const stampedUnits = events.filter((e) => e.kind === "unit").length;

  const stamp = (kind: TapEvent["kind"]) => {
    if (kind === "unit" && !next) return;
    const ms = playerEngine.getPlaybackPositionMs();
    setEvents((prev) => addTapEvent(prev, { kind, ms }));
  };

  const undo = () => {
    const last = events[events.length - 1];
    if (!last) return;
    setEvents(events.slice(0, -1));
    playerEngine.seek(Math.max(0, last.ms - REWIND_ON_UNDO_MS));
  };

  useTapSyncKeys({ stamp, undo });

  return (
    <div className="flex min-h-0 flex-col gap-[10px]">
      <div className="flex items-center justify-between gap-[8px]">
        <SegmentedControl
          options={[
            { value: "line", label: t("player.tap_sync.lines") },
            { value: "word", label: t("player.tap_sync.words") },
          ]}
          value={mode}
          onChange={(nextMode) => {
            setMode(nextMode);
            setEvents([]);
          }}
        />
        <span className="font-mono text-caption text-text-secondary">
          {formatLrcTime(positionMs)} · {stampedUnits}/
          {tapUnitCount(lines, mode)}
        </span>
      </div>
      <TapSyncLines lines={lines} mode={mode} events={events} next={next} />
      <TapSyncKeys mode={mode} />
      <div className="flex flex-wrap items-center justify-between gap-[6px]">
        <div className="flex items-center gap-[6px]">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => playerEngine.togglePlayPause()}
            aria-label={t("player.tap_sync.key_play")}
          >
            {isPlaying ? <PauseLine size={14} /> : <PlayLine size={14} />}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => stamp("pause")}
            disabled={events.length === 0}
          >
            <Music2Line size={14} />
            {t("player.tap_sync.pause")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={undo}
            disabled={events.length === 0}
            aria-label={t("player.tap_sync.undo")}
          >
            <Back2Line size={14} />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setEvents([]);
              playerEngine.seek(0);
            }}
          >
            {t("player.tap_sync.restart")}
          </Button>
        </div>
        <div className="flex items-center gap-[6px]">
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            {t("player.tap_sync.back")}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onFinish(buildTapLrc(lines, mode, events))}
            disabled={stampedUnits === 0}
          >
            {t("player.tap_sync.done")}
          </Button>
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from "react";
import { buildManualLyricsCandidate, splitTapLines } from "@/features/lyrics";
import { Button, showToast } from "@/shared/ui";
import { useTranslation } from "@/languages";
import type { Track } from "@/shared/types";
import { playerEngine } from "../engine/playerEngine";
import { TapSyncView } from "./TapSyncView";

interface PasteLyricsProps {
  target: Track;
  onDone: () => void;
}

export function PasteLyrics({ target, onDone }: PasteLyricsProps) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const result = useMemo(() => buildManualLyricsCandidate(text), [text]);
  const lineCount = result?.parsed.braccatoLyrics.length ?? 0;
  const canTapSync = useMemo(() => splitTapLines(text).length > 0, [text]);

  const save = async () => {
    if (!result || saving) return;
    setSaving(true);
    try {
      await playerEngine.saveLyricsForTrack(target, result.candidate);
      showToast(t("player.find_lyrics.done"), "checkmark");
      onDone();
    } finally {
      setSaving(false);
    }
  };

  if (syncing) {
    return (
      <TapSyncView
        text={text}
        onCancel={() => setSyncing(false)}
        onFinish={(lrc) => {
          setText(lrc);
          setSyncing(false);
        }}
      />
    );
  }

  const status = result
    ? t("player.find_lyrics.paste_detected", {
        count: lineCount,
        kind: t(`player.find_lyrics.sync_${result.candidate.syncLevel}`),
      })
    : t(
        text.trim()
          ? "player.find_lyrics.paste_invalid"
          : "player.find_lyrics.paste_formats",
      );

  return (
    <div className="flex min-h-0 flex-col gap-[10px]">
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void save();
        }}
        placeholder={t("player.find_lyrics.paste_placeholder")}
        aria-label={t("player.find_lyrics.tab_paste")}
        spellCheck={false}
        className="h-[220px] min-h-[120px] w-full resize-y rounded-item border-none bg-fill px-[12px] py-[10px] font-mono text-caption leading-[1.5] text-text-primary outline-none placeholder:text-text-tertiary"
      />
      <div className="flex items-center justify-between gap-[12px]">
        <span className="truncate text-caption text-text-tertiary">
          {status}
        </span>
        <div className="flex shrink-0 items-center gap-[6px]">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setSyncing(true)}
            disabled={!canTapSync}
            title={t("player.tap_sync.hint")}
          >
            {t("player.tap_sync.title")}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void save()}
            disabled={!result || saving}
          >
            {t("player.find_lyrics.paste_save")}
          </Button>
        </div>
      </div>
    </div>
  );
}

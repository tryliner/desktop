import { useEffect, useMemo, useState } from "react";
import { LuCheck, LuCopy } from "react-icons/lu";
import { useTranslation } from "@/languages";
import { useIsTrackCached } from "@/shared/library/cached/hooks/useIsTrackCached";
import {
  DialogActions,
  DialogButton,
  DialogHeader,
  showToast,
} from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";
import { cn } from "@/shared/lib";
import {
  listAudioOutputDevices,
  SYSTEM_DEFAULT_DEVICE_ID,
} from "@/shared/playback/engine/audioOutput";
import { playerRuntime } from "@/shared/playback/engine/playerRuntime";
import { type PlayerNerdStats } from "@/shared/playback/engine/nerdStats";

interface StatsForNerdsModalProps {
  open: boolean;
  onClose: () => void;
}

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatExpiry(expiresAtMs: number | null): string {
  if (!expiresAtMs) return "n/a";
  const diffSec = Math.max(0, Math.round((expiresAtMs - Date.now()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (h > 0) return `${h}h${m}m`;
  if (m > 0) return `${m}m`;
  return `${diffSec}s`;
}

function formatSourceLine(stats: PlayerNerdStats): string {
  if (!stats.source) return "idle";
  const parts: string[] = [];

  if (stats.source === "youtube-tv") {
    parts.push("youtube", stats.clientName ?? "TVHTML5", "tv-auth");
  } else if (stats.source === "youtube") {
    parts.push("youtube", stats.clientName ?? "innertube");
    parts.push(stats.youtubeSignedIn ? "tv-auth:fallback" : "anon");
  } else if (stats.source === "liner") {
    parts.push("liner", "presigned");
  } else if (stats.source === "soundcloud") {
    parts.push("soundcloud", "stream");
  } else if (stats.source === "local") {
    parts.push("local", "file");
  } else {
    parts.push("cache", "offline");
  }

  if (stats.standIn) parts.push("stand-in");
  return parts.join(" / ");
}

function formatCodecsLine(stats: PlayerNerdStats): string {
  const parts: string[] = [];
  if (stats.codec) {
    parts.push(stats.itag ? `${stats.codec} (${stats.itag})` : stats.codec);
  }
  if (stats.bitrate && stats.bitrate > 0) {
    parts.push(`${Math.round(stats.bitrate / 1000)} kbps`);
  }
  if (stats.mimeType) {
    parts.push(stats.mimeType.split(";")[0] ?? stats.mimeType);
  }
  if (stats.contentLength && stats.contentLength > 0) {
    parts.push(formatBytes(stats.contentLength));
  }
  return parts.length > 0 ? parts.join(" · ") : "—";
}

function formatRequestedAt(ts: number | null): string {
  if (!ts) return "—";
  const d = new Date(ts);
  // strip parenthesized long timezone name to keep it compact like YouTube's Date row
  return d.toString().replace(/\s*\([^)]*\)$/, "");
}

function formatMysteryText(stats: PlayerNerdStats): string {
  const srcShort =
    stats.source === "youtube-tv"
      ? "yt-tv"
      : stats.source === "youtube"
        ? "yt"
        : stats.source === "soundcloud"
          ? "sc"
          : (stats.source ?? "none");
  const cur = stats.currentTimeSec.toFixed(2);
  const dur = stats.durationSec > 0 ? stats.durationSec.toFixed(2) : "0.00";
  const bStart = stats.bufferedStartSec.toFixed(2);
  const bEnd = stats.bufferedEndSec.toFixed(2);
  const chunks = [
    `rs:${stats.readyState}`,
    `ns:${stats.networkState}`,
    `t:${cur}/${dur}`,
    `b:${bStart}-${bEnd}`,
    `src:${srcShort}`,
    `blob:${stats.isBlobUrl ? 1 : 0}`,
    `ttfb:${stats.ttfbMs}ms`,
    `exp:${formatExpiry(stats.expiresAtMs)}`,
    `rec:${stats.recoveryAttempts}`,
  ];
  return chunks.join(" ");
}

function StatRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[136px_minmax(0,1fr)] items-center gap-x-[12px] py-[4px]">
      <span className="truncate text-right text-[12px] font-[600] text-text-secondary select-none">
        {label}
      </span>
      <div className="min-w-0 font-mono text-[12px] leading-[17px] text-text-primary">
        {children}
      </div>
    </div>
  );
}

export default function StatsForNerdsModal({
  open,
  onClose,
}: StatsForNerdsModalProps) {
  const { t } = useTranslation();
  const [stats, setStats] = useState<PlayerNerdStats | null>(() =>
    open ? (playerRuntime?.getNerdStats() ?? null) : null,
  );
  const [outputLabel, setOutputLabel] = useState<string>("default");
  const [copiedId, setCopiedId] = useState(false);

  const isCached = useIsTrackCached(stats?.trackId ?? undefined);

  useEffect(() => {
    if (!open) return;
    const poll = () => {
      setStats(playerRuntime?.getNerdStats() ?? null);
    };
    poll();
    const timer = setInterval(poll, 400);
    return () => clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void listAudioOutputDevices().then((snapshot) => {
      if (!alive) return;
      const selectedId =
        playerRuntime?.getNerdStats().audioOutputDeviceId ??
        SYSTEM_DEFAULT_DEVICE_ID;
      if (selectedId === SYSTEM_DEFAULT_DEVICE_ID) {
        setOutputLabel(
          snapshot.defaultDeviceLabel
            ? `default (${snapshot.defaultDeviceLabel})`
            : "default",
        );
        return;
      }
      const match = snapshot.devices.find((d) => d.deviceId === selectedId);
      setOutputLabel(match ? match.label : selectedId);
    });
    return () => {
      alive = false;
    };
  }, [open, stats?.audioOutputDeviceId]);

  const primaryId = stats?.videoId || stats?.trackId || "—";
  const showSecondaryTrackId = Boolean(
    stats?.videoId && stats?.trackId && stats.videoId !== stats.trackId,
  );

  const sourceLine = useMemo(
    () => (stats ? formatSourceLine(stats) : "idle"),
    [stats],
  );
  const codecsLine = useMemo(
    () => (stats ? formatCodecsLine(stats) : "—"),
    [stats],
  );
  const mysteryText = useMemo(
    () => (stats ? formatMysteryText(stats) : "—"),
    [stats],
  );

  const cacheLine = useMemo(() => {
    if (!stats) return "—";
    if (stats.fromCache) {
      return `HIT (${formatBytes(stats.cacheBytes)}, blob)`;
    }
    if (isCached) {
      return "CACHED (active stream)";
    }
    return "MISS (streaming)";
  }, [stats, isCached]);

  const bufferPct = useMemo(() => {
    if (!stats) return 0;
    if (stats.fromCache || stats.isBlobUrl) return 100;
    if (stats.durationSec > 0) {
      return Math.min(
        100,
        Math.max(
          0,
          (stats.bufferAheadSec / Math.min(stats.durationSec, 120)) * 100,
        ),
      );
    }
    return Math.min(100, (stats.bufferAheadSec / 60) * 100);
  }, [stats]);

  const handleCopyId = () => {
    if (!primaryId || primaryId === "—") return;
    void navigator.clipboard.writeText(primaryId).then(() => {
      setCopiedId(true);
      showToast(t("player.stats.copied_id"), "checkmark", {
        description: primaryId,
      });
      setTimeout(() => setCopiedId(false), 1500);
    });
  };

  const handleCopyDebug = () => {
    if (!stats) return;
    const dump = [
      `Video ID: ${primaryId}${showSecondaryTrackId ? ` (track: ${stats.trackId})` : ""}`,
      `Source: ${sourceLine}`,
      `Cache: ${cacheLine}`,
      `Codecs: ${codecsLine}`,
      `Volume / DSP: ${Math.round(stats.volume * 100)}% / ${stats.playbackRate.toFixed(2)}x / pitch ${stats.pitchSemitones >= 0 ? "+" : ""}${stats.pitchSemitones.toFixed(1)}st / eq:${stats.isEqEnabled ? "on" : "off"} / rev:${stats.isReverbEnabled ? "on" : "off"}`,
      `Output: ${outputLabel} / ${stats.audioContextSampleRate ? `${(stats.audioContextSampleRate / 1000).toFixed(1)}kHz (${stats.audioContextState})` : "bypass"}`,
      `Buffer Health: ${stats.bufferAheadSec.toFixed(2)} s`,
      `Requested: ${formatRequestedAt(stats.requestedAtMs)} (TTFB ${stats.ttfbMs} ms)`,
      `Mystery Text: ${mysteryText}`,
    ].join("\n");
    void navigator.clipboard.writeText(dump).then(() => {
      showToast(t("player.stats.copied_debug"), "checkmark");
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
      maxWidth={560}
    >
      <div className="flex flex-col px-[20px] pb-[20px]">
        <DialogHeader
          className="mb-[12px]"
          title={t("player.stats_for_nerds")}
        />

        <div className="rounded-item bg-black/[0.04] px-[12px] py-[10px] dark:bg-black/45">
          <StatRow label="Video ID">
            <div className="flex items-center gap-[8px]">
              <span className="truncate select-all">
                {primaryId}
                {showSecondaryTrackId ? (
                  <span className="text-text-tertiary">
                    {" "}
                    / {stats?.trackId}
                  </span>
                ) : null}
              </span>
              {primaryId !== "—" ? (
                <button
                  type="button"
                  onClick={handleCopyId}
                  title={t("player.stats.copy_id")}
                  className={cn(
                    "inline-flex size-[22px] shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-fill-hover text-text-secondary transition-colors hover:bg-fill-strong hover:text-text-primary",
                    copiedId && "text-accent-brand-text",
                  )}
                >
                  {copiedId ? <LuCheck size={12} /> : <LuCopy size={12} />}
                </button>
              ) : null}
            </div>
          </StatRow>

          <StatRow label="Source">
            <span className="break-all">{sourceLine}</span>
          </StatRow>

          <StatRow label="Cache">
            <span
              className={cn(
                stats?.fromCache
                  ? "text-emerald-600 dark:text-emerald-400"
                  : isCached
                    ? "text-sky-600 dark:text-sky-400"
                    : "text-text-primary",
              )}
            >
              {cacheLine}
            </span>
          </StatRow>

          <StatRow label="Codecs">
            <span className="break-all">{codecsLine}</span>
          </StatRow>

          <StatRow label="Volume / DSP">
            <span>
              {stats
                ? `${Math.round(stats.volume * 100)}% / ${stats.playbackRate.toFixed(2)}x · pitch ${
                    stats.isPitchLinked
                      ? "linked"
                      : `${stats.pitchSemitones >= 0 ? "+" : ""}${stats.pitchSemitones.toFixed(1)}st`
                  } · eq:${stats.isEqEnabled ? "on" : "off"} · rev:${stats.isReverbEnabled ? "on" : "off"}`
                : "—"}
            </span>
          </StatRow>

          <StatRow label="Audio Output">
            <span className="block truncate" title={outputLabel}>
              {outputLabel}
              {stats ? (
                <span className="text-text-tertiary">
                  {" "}
                  ·{" "}
                  {stats.audioContextSampleRate
                    ? `${(stats.audioContextSampleRate / 1000).toFixed(1)}kHz (${stats.audioContextState})`
                    : "direct"}
                </span>
              ) : null}
            </span>
          </StatRow>

          <StatRow label="Buffer Health">
            <div className="flex items-center gap-[10px]">
              <div className="relative h-[10px] flex-1 overflow-hidden rounded-[2px] bg-black/15 dark:bg-white/10">
                <div
                  className="h-full bg-accent-brand transition-[width] duration-300 ease-out"
                  style={{ width: `${bufferPct}%` }}
                />
              </div>
              <span className="w-[64px] shrink-0 text-right tabular-nums">
                {stats ? `${stats.bufferAheadSec.toFixed(2)} s` : "0.00 s"}
              </span>
            </div>
          </StatRow>

          <StatRow label="Stream Requested">
            <span className="break-words">
              {formatRequestedAt(stats?.requestedAtMs ?? null)}
              {stats && stats.ttfbMs > 0 ? (
                <span className="text-text-tertiary"> ({stats.ttfbMs} ms)</span>
              ) : null}
            </span>
          </StatRow>

          <StatRow label="Mystery Text">
            <span className="break-all text-text-secondary">{mysteryText}</span>
          </StatRow>
        </div>

        <DialogActions className="mt-[16px]">
          <DialogButton variant="secondary" onClick={handleCopyDebug}>
            {t("player.stats.copy_debug")}
          </DialogButton>
          <DialogButton variant="primary" onClick={onClose}>
            {t("common.close")}
          </DialogButton>
        </DialogActions>
      </div>
    </Dialog>
  );
}

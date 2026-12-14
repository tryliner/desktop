import { useState } from "react";
import { usePlayerState } from "@/shared/playback/usePlayerState";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { TimelineSlider, formatPlaybackTime } from "@/features/player";

export function FullscreenTimeline() {
  const player = usePlayerState();
  const [scrubMs, setScrubMs] = useState<number | null>(null);

  return (
    <div className="flex w-full flex-col gap-[4px]">
      <TimelineSlider
        disabled={player.transportLocked}
        positionMs={player.positionMs}
        durationMs={player.durationMs}
        onScrub={setScrubMs}
        onSeek={(pos) => {
          setScrubMs(null);
          playerEngine.seek(pos);
        }}
        size="md"
        className="w-full"
      />
      <div className="flex items-center justify-between font-montserrat text-caption font-[500] tabular-nums text-white/70">
        <span>{formatPlaybackTime(scrubMs ?? player.positionMs)}</span>
        <span>{formatPlaybackTime(player.durationMs)}</span>
      </div>
    </div>
  );
}

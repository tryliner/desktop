import { useTranslation } from "@/languages";
import { ScrollableText } from "@/shared/ui";
import { useNowPlaying } from "@/shared/realtime";
import { cn } from "@/shared/lib";

interface ProfileNowPlayingProps {
  userId: string;
}

/**
 * What the person is listening to right now, live, under their name; or just that they are online.
 * Nothing at all when they hide their activity, are offline, or the socket has no answer yet.
 */
export function ProfileNowPlaying({ userId }: ProfileNowPlayingProps) {
  const { t } = useTranslation();
  const listener = useNowPlaying(userId);
  if (!listener || listener.status !== "ready" || !listener.online) return null;

  const song = listener.nowPlaying;
  const line = song
    ? `${song.track.title} · ${song.track.artists.map((a) => a.name).join(", ")}`
    : null;

  return (
    <div
      className="flex min-w-0 items-center gap-1.5 text-body leading-[18px] font-[500] text-text-secondary"
      data-testid="profile-now-playing"
    >
      <span
        aria-hidden
        className={cn(
          "size-[7px] shrink-0 rounded-full bg-[#34c759]",
          song?.playing && "animate-pulse",
        )}
      />
      <span className="shrink-0 text-text-tertiary">
        {song
          ? t(song.playing ? "now_playing.listening" : "now_playing.paused")
          : t("now_playing.online")}
      </span>
      {line ? <ScrollableText text={line} className="min-w-0" /> : null}
    </div>
  );
}

import { useTranslation } from "@/languages";
import { ScrollableText } from "@/shared/ui";
import { cn } from "@/shared/lib";
import type { ProfilePresence } from "../hooks/useProfilePresence";

/** the green dot at the bottom right of the avatar: the person is online */
export function OnlineDot({ presence }: { presence: ProfilePresence }) {
  const { t } = useTranslation();
  if (!presence.online) return null;
  return (
    <span
      role="img"
      aria-label={t("now_playing.online")}
      data-testid="profile-online-dot"
      className="pointer-events-none absolute right-[-3px] bottom-[-3px] size-[18px] rounded-full bg-[#eeeef1] p-[3px] dark:bg-[#161618]"
    >
      <span className="block size-full rounded-full bg-[#34c759]" />
    </span>
  );
}

/**
 * What the person is listening to right now, under their name; or just that they are online.
 * Nothing when they are offline or hide their activity.
 */
export function ProfileNowPlaying({ presence }: { presence: ProfilePresence }) {
  const { t } = useTranslation();
  if (!presence.online) return null;

  return (
    <div
      className="flex min-w-0 items-center gap-1.5 text-body leading-[18px] font-[500] text-text-secondary"
      data-testid="profile-now-playing"
    >
      <span
        aria-hidden
        className={cn(
          "size-[7px] shrink-0 rounded-full bg-[#34c759]",
          presence.playing && "animate-pulse",
        )}
      />
      <span className="shrink-0 text-text-tertiary">
        {presence.song
          ? t(presence.playing ? "now_playing.listening" : "now_playing.paused")
          : t("now_playing.online")}
      </span>
      {presence.song ? (
        <ScrollableText text={presence.song} className="min-w-0" />
      ) : null}
    </div>
  );
}

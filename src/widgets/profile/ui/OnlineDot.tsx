import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ProfilePresence } from "../hooks/useProfilePresence";

// the avatar is 72px with a 12px corner (`rounded-item`); the dot is 22px with its ring. The
// corner's arc crosses the diagonal 12 * (1 - 1/sqrt(2)) = 3.5px in from both edges: the dot's
// centre sits there, a pixel higher, so it hugs the rounded corner evenly
const DOT_CLASS = "right-[-7.5px] bottom-[-6.5px] size-[22px] p-[3.5px]";

/** the green dot on the avatar's bottom right corner: the person is online */
export function OnlineDot({ presence }: { presence: ProfilePresence }) {
  const { t } = useTranslation();
  if (!presence.online) return null;
  return (
    <span
      role="img"
      aria-label={t("now_playing.online")}
      data-testid="profile-online-dot"
      className={cn(
        "pointer-events-none absolute rounded-full bg-[#eeeef1] dark:bg-[#161618]",
        DOT_CLASS,
      )}
    >
      <span className="block size-full rounded-full bg-[#34c759]" />
    </span>
  );
}

import UserCheckIcon from "~icons/ph/user-check-bold";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import "@/entities/badge/ui/badges.css";
import { formatFriendsSince } from "../lib/formatProfileStats";

/**
 * Sits next to the name like the badge strip and shares its fitted sizing
 * (badges.css), so both line up with the name's capitals.
 */
export function FriendMark({ since }: { since?: string }) {
  const { t, locale } = useTranslation();
  const date = formatFriendsSince(since, locale);
  return (
    <span
      title={
        date ? t("profile.friend_since", { date }) : t("profile.friend_status")
      }
      className={cn(
        "liner-badges liner-badges--fit !bg-emerald-400/12 text-emerald-400",
      )}
    >
      <span className="liner-badge">
        <UserCheckIcon width="100%" height="100%" />
      </span>
    </span>
  );
}

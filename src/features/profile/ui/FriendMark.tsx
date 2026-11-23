import UserCheckIcon from "~icons/ph/user-check-bold";
import { useTranslation } from "@/languages";
import { formatFriendsSince } from "../lib/formatProfileStats";

export function FriendMark({ since }: { since?: string }) {
  const { t, locale } = useTranslation();
  const date = formatFriendsSince(since, locale);
  return (
    <span
      title={
        date ? t("profile.friend_since", { date }) : t("profile.friend_status")
      }
      className="flex size-6 shrink-0 items-center justify-center rounded-[8px] bg-emerald-400/12 text-emerald-400"
    >
      <UserCheckIcon width={14} height={14} />
    </span>
  );
}

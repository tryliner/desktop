import { useTranslation } from "@/languages";
import { useAuthStore } from "@/entities/session";
import { useMyBadges } from "@/features/discord";
import { useDevProfileArt } from "@/widgets/settings/model/useDevProfileArt";
import { badgeAlignOf, LinerBadges } from "@/entities/badge";
import { userDisplayName } from "@/entities/user";
import { cn } from "@/shared/lib";
import { UserAvatar } from "@/shared/ui";
import { RollText } from "./AccountTiles";
import { formatMonth } from "./accountFormat";

const PROFILE_NAME_FONT = "font-[600] tracking-[-0.4px]";
const AVATAR_SIZE = 64;

export function AccountMiniProfile() {
  const { t, locale } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const badges = useMyBadges();
  const devArt = useDevProfileArt();
  if (!user) return null;

  const name = userDisplayName(user) ?? "Liner";
  const avatarUser = {
    ...user,
    avatarUrl: user.avatarUrl ?? devArt.avatarUrl,
  };
  const details = [
    user.username ? `@${user.username}` : user.email,
    user.createdAt
      ? t("settings.account.member_since", {
          date: formatMonth(user.createdAt, locale),
        })
      : null,
  ].filter(Boolean);

  return (
    <div className="flex items-center gap-[14px] px-[2px] pt-[4px] pb-[4px]">
      <div className="relative shrink-0">
        <UserAvatar
          user={avatarUser}
          size={AVATAR_SIZE}
          className="border-0 bg-bg-panel [mask-image:radial-gradient(circle_at_60px_60px,transparent_11px,#000_11.5px)]"
        />
        <span className="absolute -right-[3px] -bottom-[3px] size-[14px] rounded-full bg-emerald-500" />
      </div>
      <div className="flex min-w-0 flex-col gap-[2px]">
        <div
          className="flex min-w-0 items-baseline gap-[8px]"
          data-badge-align={badgeAlignOf(name)}
        >
          <span
            className={cn(
              "truncate pb-[2px] text-[28px] leading-[1.15] text-text-primary",
              PROFILE_NAME_FONT,
            )}
          >
            {name}
          </span>
          <LinerBadges
            badges={badges}
            className={cn("text-[28px]", PROFILE_NAME_FONT)}
          />
        </div>
        <RollText
          value={details.join(" · ")}
          className="truncate text-body text-text-secondary"
        />
      </div>
    </div>
  );
}

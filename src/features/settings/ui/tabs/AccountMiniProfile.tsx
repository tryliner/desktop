import { useEffect, useState } from "react";
import { useTranslation } from "@/languages";
import { useAuthStore } from "@/features/auth";
import { useMyBadges } from "@/features/discord";
import { NAME_FONT_CLASS, useDevProfileArt } from "@/features/profile";
import type { ProfileNameFont } from "@/features/profile";
import { LinerBadges } from "@/entities/badge";
import { userDisplayName } from "@/entities/user";
import { api } from "@/shared/api";
import { cn } from "@/shared/lib";
import { UserAvatar } from "@/shared/ui";
import { formatMonth } from "./accountFormat";

const PROFILE_NAME_FONT: ProfileNameFont = "medeo-pixel";
const AVATAR_SIZE = 64;

function useNameFont(userId: string | undefined): ProfileNameFont {
  const [font, setFont] = useState<ProfileNameFont | null>(null);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    api
      .getMyProfile()
      .then((profile) => {
        if (alive) setFont(profile.identity.nameFont);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId]);

  return font ?? PROFILE_NAME_FONT;
}

export function AccountMiniProfile() {
  const { t, locale } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const badges = useMyBadges();
  const devArt = useDevProfileArt();
  const nameFont = useNameFont(user?.id);
  if (!user) return null;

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
        <div className="flex min-w-0 items-center gap-[8px]">
          <span
            className={cn(
              "truncate pb-[2px] text-[28px] leading-[1.15] text-text-primary",
              NAME_FONT_CLASS[nameFont],
            )}
          >
            {userDisplayName(user) ?? "Liner"}
          </span>
          <LinerBadges badges={badges} size={20} />
        </div>
        <span className="truncate text-body text-text-secondary">
          {details.join(" · ")}
        </span>
      </div>
    </div>
  );
}

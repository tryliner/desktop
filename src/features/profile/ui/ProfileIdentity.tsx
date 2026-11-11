import { useTranslation } from "@/languages";
import { UserAvatar } from "@/shared/ui";
import { userDisplayName } from "@/entities/user";
import type { NameFont, ProfileUser } from "@/shared/contracts";
import { cn } from "@/shared/lib";
import { ProfileBadges } from "./ProfileBadges";

const ROUND = { borderRadius: "50%" };

const NAME_FONT_CLASS: Record<NameFont, string> = {
  medeo: "font-sans font-[600] tracking-[-0.02em]",
  "medeo-pixel": "font-medeo-pixel font-[400] tracking-[-0.3px]",
  pixelify: "font-pixelify font-[600]",
  playfair: "font-playfair font-[800] italic",
  barcode: "font-barcode font-[400]",
  "broken-fax": "font-broken-fax font-[400]",
  comic: "font-comic font-[400]",
};

export function ProfileIdentity({ user }: { user: ProfileUser }) {
  return (
    <div className="flex min-w-0 items-center gap-4">
      <UserAvatar
        user={user}
        size={72}
        className="border-white/10 bg-bg-panel"
        style={ROUND}
      />
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <h2
            className={cn(
              "m-0 truncate pb-0.5 text-[38px] leading-[1.2] text-text-primary",
              NAME_FONT_CLASS[user.nameFont ?? "medeo"],
            )}
          >
            {userDisplayName(user)}
          </h2>
          <ProfileBadges badges={user.badges} />
        </div>
        {user.username ? (
          <p className="m-0 truncate text-title leading-[1.3] text-text-secondary">
            @{user.username}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function ProfileAbout({ bio }: { bio: string | null }) {
  const { t } = useTranslation();

  return (
    <p className="m-0 line-clamp-3 min-w-0 text-body leading-[1.25] font-[500] break-words text-text-secondary select-text">
      {bio ?? t("profile.no_bio")}
    </p>
  );
}

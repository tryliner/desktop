import { CameraLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { UserAvatar } from "@/shared/ui";
import { userDisplayName } from "@/entities/user";
import { cn } from "@/shared/lib";
import type {
  ProfileCard,
  ProfileFriends,
  ProfileNameFont,
} from "../model/types";

const ROUND = { borderRadius: "50%" };

export const NAME_FONT_CLASS: Record<ProfileNameFont, string> = {
  medeo: "font-sans font-[600] tracking-[-0.02em]",
  "medeo-pixel": "font-medeo-pixel font-[400] tracking-[-0.3px]",
  pixelify: "font-pixelify font-[600]",
  playfair: "font-playfair font-[800] italic",
  barcode: "font-barcode font-[400]",
  "broken-fax": "font-broken-fax font-[400]",
  comic: "font-comic font-[400]",
};

interface ProfileIdentityProps {
  profile: ProfileCard;
  /** edit mode: the avatar itself becomes the button that changes it */
  onPickAvatar?: () => void;
}

export function ProfileIdentity({
  profile,
  onPickAvatar,
}: ProfileIdentityProps) {
  const { t } = useTranslation();
  const avatar = (
    <UserAvatar
      user={profile}
      size={72}
      className={cn(
        "border-0 bg-bg-panel",
        profile.online &&
          !onPickAvatar &&
          "[mask-image:radial-gradient(circle_at_68px_68px,transparent_12px,#000_12.5px)]",
      )}
    />
  );

  return (
    <div className="flex min-w-0 items-center gap-4">
      <div className="relative shrink-0">
        {onPickAvatar ? (
          <button
            type="button"
            aria-label={t("profile.edit.change_avatar")}
            onClick={onPickAvatar}
            className="group relative block cursor-pointer rounded-item border-0 bg-transparent p-0 active:scale-[0.97] transition-transform duration-100"
          >
            {avatar}
            <span className="absolute inset-0 flex items-center justify-center rounded-item bg-black/45 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
              <CameraLine size={22} />
            </span>
          </button>
        ) : (
          avatar
        )}
        {profile.online && !onPickAvatar ? (
          <span className="absolute -right-1 -bottom-1 size-4 rounded-full bg-emerald-500" />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <h2
            className={cn(
              "m-0 truncate pb-0.5 text-[38px] leading-[1.2] text-text-primary",
              NAME_FONT_CLASS[profile.nameFont ?? "medeo"],
            )}
          >
            {userDisplayName(profile) || (
              <span className="text-text-tertiary">{t("profile.no_name")}</span>
            )}
          </h2>
          {profile.badge ? (
            <span className="flex shrink-0 text-text-primary">
              {profile.badge}
            </span>
          ) : null}
        </div>
        {profile.username ? (
          <p className="m-0 truncate text-title leading-[1.3] text-text-secondary">
            @{profile.username}
          </p>
        ) : null}
      </div>
    </div>
  );
}

interface ProfileAboutProps {
  bio?: string | null;
  friends?: ProfileFriends;
}

/**
 * The bio and the friends preview under the name. Without a bio the friends sit on the left, under
 * the avatar, instead of floating alone at the far end; with neither the cell stays empty so the
 * grid keeps its columns.
 */
export function ProfileAbout({ bio, friends }: ProfileAboutProps) {
  const { t } = useTranslation();
  const text = bio?.trim();

  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-4",
        text ? "justify-between" : "justify-start",
      )}
    >
      {text ? (
        <p className="m-0 line-clamp-3 max-w-[220px] min-w-0 text-body leading-[1.25] font-[500] break-words text-text-secondary select-text">
          {text}
        </p>
      ) : null}
      {friends ? (
        <div className="flex shrink-0 items-center gap-2.5">
          <div className="flex">
            {friends.preview.slice(0, 3).map((friend, index) => (
              <UserAvatar
                key={friend.username ?? index}
                user={friend}
                size={30}
                className={
                  index > 0
                    ? "-ml-2.5 border-2 border-bg-panel bg-bg-panel"
                    : "border-0 bg-bg-panel"
                }
                style={ROUND}
              />
            ))}
          </div>
          <div className="flex flex-col">
            <span className="text-body font-[500] tracking-[0.02em] text-text-primary">
              {t("profile.friends", { count: friends.count })}
            </span>
            <span className="text-caption tracking-[0.02em] text-text-secondary">
              {t("profile.online", { count: friends.online })}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

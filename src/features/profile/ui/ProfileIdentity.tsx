import { useEffect, useRef, useState } from "react";
import { CameraLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { ScrollableText, UserAvatar } from "@/shared/ui";
import { userDisplayName } from "@/entities/user";
import { badgeAlignOf } from "@/entities/badge";
import { cn } from "@/shared/lib";
import type { ProfileCard } from "../model/types";
import { ProfileBioModal } from "./ProfileBioModal";
import { useProfilePresence } from "../hooks/useProfilePresence";
import { OnlineDot } from "./OnlineDot";

/** the name font on a profile: one for everyone (picking another is a Plus feature) */
export const PROFILE_NAME_CLASS = "font-sans font-[600] tracking-[-0.02em]";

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
  const presence = useProfilePresence(profile);
  const displayName = userDisplayName(profile);
  const avatar = (
    <UserAvatar user={profile} size={72} className="border-0 bg-bg-panel" />
  );

  return (
    <div className="flex max-w-[400px] min-w-0 items-center gap-4">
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
        <OnlineDot presence={presence} />
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <div
          className="flex min-w-0 items-baseline gap-2"
          // the badge strip meets the middle of the capitals, or of the lowercase letters
          data-badge-align={badgeAlignOf(displayName)}
        >
          <h2
            className={cn(
              "m-0 min-w-0 text-[38px] leading-[1.05] text-text-primary",
              PROFILE_NAME_CLASS,
            )}
          >
            {displayName ? (
              <ScrollableText text={displayName} className="pb-0.5" />
            ) : (
              <span className="text-text-tertiary">{t("profile.no_name")}</span>
            )}
          </h2>
          {profile.badge ? (
            // the name's own font, so a fitted badge strip is one cap height of it
            <span
              className={cn(
                "flex shrink-0 text-[38px] text-text-primary",
                PROFILE_NAME_CLASS,
              )}
            >
              {profile.badge}
            </span>
          ) : null}
        </div>
        {profile.username ? (
          <ScrollableText
            text={`@${profile.username}`}
            className="text-title leading-[1.2] text-text-secondary"
          />
        ) : null}
      </div>
    </div>
  );
}

interface ProfileAboutProps {
  bio?: string | null;
  person: ProfileCard;
}

function useClamped<T extends HTMLElement>(text: string) {
  const ref = useRef<T>(null);
  const [clamped, setClamped] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setClamped(el.scrollHeight - el.clientHeight > 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);
  return { ref, clamped };
}

export function ProfileAbout({ bio, person }: ProfileAboutProps) {
  const { t } = useTranslation();
  const text = bio?.trim() ?? "";
  const { ref, clamped } = useClamped<HTMLParagraphElement>(text);
  const [open, setOpen] = useState(false);
  if (!text) return null;

  return (
    <>
      <div className="relative min-w-0">
        <p
          ref={ref}
          className="m-0 line-clamp-2 min-w-0 text-body leading-[18px] font-[500] break-words whitespace-pre-line text-text-secondary select-text"
        >
          {text}
        </p>
        {clamped ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="group absolute right-0 bottom-0 h-[18px] transform-gpu cursor-pointer border-0 bg-[linear-gradient(to_right,transparent,#eeeef1_28px)] py-0 pr-0 pl-9 text-body leading-[18px] font-[600] dark:bg-[linear-gradient(to_right,transparent,#161618_28px)]"
          >
            <span className="font-[500] text-text-tertiary">… </span>
            <span className="text-text-secondary transition-colors duration-150 ease-out group-hover:text-text-primary">
              {t("profile.bio_more")}
            </span>
          </button>
        ) : null}
      </div>
      <ProfileBioModal
        open={open}
        onClose={() => setOpen(false)}
        person={person}
        bio={text}
      />
    </>
  );
}

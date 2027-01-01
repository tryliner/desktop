import { useCallback, useEffect, useRef, useState } from "react";
import { CloseLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { userDisplayName } from "@/entities/user";
import Dialog from "@/shared/ui/Dialog";
import { DialogHeader, Panel, ScrollableText, UserAvatar } from "@/shared/ui";
import { cn } from "@/shared/lib";
import type { ProfileCard } from "../model/types";
import { PROFILE_NAME_CLASS } from "./ProfileIdentity";

interface ProfileBioModalProps {
  open: boolean;
  onClose: () => void;
  person: ProfileCard;
  bio: string;
}

const FADE = 7;

function edgeMask(el: HTMLElement): string {
  const { scrollTop, clientHeight, scrollHeight } = el;
  const top = scrollTop > 2 ? "transparent 0%" : "black 0%";
  const bottom =
    scrollTop + clientHeight < scrollHeight - 2
      ? "transparent 100%"
      : "black 100%";
  return `linear-gradient(to bottom, ${top}, black ${FADE}%, black ${100 - FADE}%, ${bottom})`;
}

export function ProfileBioModal({
  open,
  onClose,
  person,
  bio,
}: ProfileBioModalProps) {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [mask, setMask] = useState<string | undefined>();
  const name = userDisplayName(person) || t("profile.no_name");

  const updateMask = useCallback(() => {
    if (scrollRef.current) setMask(edgeMask(scrollRef.current));
  }, []);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(updateMask);
    const el = scrollRef.current;
    if (!el) return () => cancelAnimationFrame(frame);
    const observer = new ResizeObserver(updateMask);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [open, bio, updateMask]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
      maxWidth={440}
      zIndex={260}
      backdropClassName="bg-black/40 !backdrop-blur-none"
      className="pt-[20px] !bg-[#f5f5f7] dark:!bg-[#161618] !backdrop-blur-none !backdrop-saturate-100"
    >
      <div className="flex flex-col gap-[14px] px-[20px] pb-[20px]">
        <div className="flex items-center gap-[12px] pr-[24px]">
          <UserAvatar
            user={person}
            size={44}
            className="shrink-0 border-0 bg-bg-panel"
          />
          <DialogHeader
            className="min-w-0 flex-1 items-center"
            title={
              <span className="flex min-w-0 flex-col">
                <span className="flex min-w-0 items-center gap-1.5">
                  <ScrollableText
                    text={name}
                    className={cn(
                      "text-[19px] leading-[1.2] text-text-primary",
                      PROFILE_NAME_CLASS,
                    )}
                  />
                  {person.badge ? (
                    <span className="flex shrink-0 origin-left scale-[0.75] text-text-primary">
                      {person.badge}
                    </span>
                  ) : null}
                </span>
                {person.username ? (
                  <ScrollableText
                    text={`@${person.username}`}
                    className="text-caption font-[500] text-text-tertiary"
                  />
                ) : null}
              </span>
            }
          />
        </div>
        <button
          type="button"
          aria-label={t("common.close")}
          onClick={onClose}
          className="absolute top-[10px] right-[10px] z-10 inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-[9px] border-0 bg-transparent p-0 text-text-tertiary transition-colors hover:bg-fill hover:text-text-primary"
        >
          <CloseLine size={17} />
        </button>
        <Panel className="overflow-hidden">
          <div
            ref={scrollRef}
            onScroll={updateMask}
            className="max-h-[320px] overflow-y-auto px-[14px] py-[12px] text-body font-[400] leading-[1.6] break-words whitespace-pre-line text-text-secondary select-text"
            style={
              mask ? { WebkitMaskImage: mask, maskImage: mask } : undefined
            }
          >
            {bio}
          </div>
        </Panel>
      </div>
    </Dialog>
  );
}

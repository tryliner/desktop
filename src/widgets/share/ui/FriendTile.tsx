import type { ReactNode } from "react";
import CheckIcon from "~icons/ph/check-bold";
import BangIcon from "~icons/ph/exclamation-mark-bold";
import { personName, type FriendEntry } from "@/features/friends";
import { cn } from "@/shared/lib";
import { UserAvatar } from "@/shared/ui";
import type { DeliveryMark } from "../model/useShareDelivery";

const BADGE_BASE =
  "absolute rounded-full bg-[#f5f5f7] p-[2.5px] transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#161618]";

function Badge({
  shown,
  className,
  children,
}: {
  shown: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        BADGE_BASE,
        shown ? "scale-100 opacity-100" : "scale-[0.4] opacity-0",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function FriendTile({
  entry,
  size,
  picked,
  mark,
  disabled,
  onToggle,
}: {
  entry: FriendEntry;
  size: number;
  picked: boolean;
  mark?: DeliveryMark;
  disabled: boolean;
  onToggle: (id: string) => void;
}) {
  const { user, online } = entry;
  return (
    <button
      type="button"
      aria-pressed={picked}
      disabled={disabled}
      onClick={() => onToggle(user.id)}
      className={cn(
        "flex w-full cursor-pointer flex-col items-center gap-[7px] border-0 bg-transparent p-0 text-text-primary transition-[opacity,scale] duration-200 active:scale-[0.96] disabled:cursor-default disabled:active:scale-100",
        disabled || mark === "stranger" ? "opacity-40" : "opacity-100",
      )}
    >
      <span className="relative block">
        <UserAvatar
          user={user}
          size={size}
          className="border-0 bg-fill-strong"
          style={{ borderRadius: size * 0.286 }}
        />
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 flex items-center justify-center bg-black/55 transition-opacity duration-200",
            mark === "sending" ? "opacity-100" : "opacity-0",
          )}
          style={{ borderRadius: size * 0.286 }}
        >
          <span className="size-[20px] animate-spin rounded-full border-[2px] border-white/30 border-t-white" />
        </span>
        <Badge
          shown={Boolean(online) && !picked && !mark}
          className="-right-[3px] -bottom-[3px]"
        >
          <span className="block size-[10px] rounded-full bg-[#34c759]" />
        </Badge>
        <Badge
          shown={(picked && !mark) || mark === "sent"}
          className="-right-[6px] -bottom-[6px]"
        >
          <span className="flex size-[19px] items-center justify-center rounded-full bg-accent-brand text-btn-primary-text">
            <CheckIcon width={11} height={11} />
          </span>
        </Badge>
        <Badge shown={mark === "failed"} className="-right-[6px] -bottom-[6px]">
          <span className="flex size-[19px] items-center justify-center rounded-full bg-accent-primary text-white">
            <BangIcon width={11} height={11} />
          </span>
        </Badge>
      </span>
      <span
        className={cn(
          "max-w-full truncate font-[500]",
          size > 60
            ? "text-[15px] leading-[20px]"
            : "text-[12.5px] leading-[17px]",
        )}
      >
        {personName(user)}
      </span>
    </button>
  );
}

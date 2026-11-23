import { motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { EASE } from "../lib/motion";
import type { FriendsTab } from "../model/types";

interface FriendsTabsProps {
  tab: FriendsTab;
  onChange: (tab: FriendsTab) => void;
  friendsTotal: number;
  incomingTotal: number;
}

function Count({ value, accent }: { value: number; accent?: boolean }) {
  if (value <= 0) return null;
  return (
    <motion.span
      key={value}
      initial={{ scale: 0.7, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.14, ease: EASE }}
      className={cn(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-[5px] text-[11px] leading-none font-[800] tabular-nums",
        accent
          ? "bg-[#FF3B30] text-white dark:bg-[#FF453A]"
          : "bg-fill-strong text-text-secondary",
      )}
    >
      {value}
    </motion.span>
  );
}

export function FriendsTabs({
  tab,
  onChange,
  friendsTotal,
  incomingTotal,
}: FriendsTabsProps) {
  const { t } = useTranslation();
  const tabs: { id: FriendsTab; label: string; count: number }[] = [
    { id: "friends", label: t("friends.tab_friends"), count: friendsTotal },
    { id: "requests", label: t("friends.tab_requests"), count: incomingTotal },
  ];
  return (
    <div
      role="tablist"
      className="relative mt-4 grid grid-cols-2 rounded-[12px] bg-fill-subtle p-[3px]"
    >
      <motion.span
        aria-hidden
        initial={false}
        animate={{ x: tab === "requests" ? "100%" : "0%" }}
        transition={{ duration: 0.2, ease: EASE }}
        className="pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-[9px] bg-fill-strong"
      />
      {tabs.map((item) => {
        const active = tab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative z-[1] flex h-8 cursor-pointer items-center justify-center gap-2 rounded-[9px] border-0 bg-transparent text-label font-[600] transition-colors duration-150",
              active
                ? "text-text-primary"
                : "text-text-secondary hover:text-text-primary",
            )}
          >
            <span className="relative">{item.label}</span>
            <span className="relative flex">
              <Count value={item.count} accent={item.id === "requests"} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

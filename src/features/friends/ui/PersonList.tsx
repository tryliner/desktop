import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import MagnifierIcon from "~icons/ph/magnifying-glass-bold";
import UsersIcon from "~icons/ph/users-bold";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { useEdgeFade } from "../hooks/useEdgeFade";
import { FADE_MOTION } from "../lib/motion";
import { matchesQuery } from "../lib/format";
import type { FriendPerson } from "../model/types";

export type LoadStatus = "loading" | "ready" | "failed";

const LOAD_MORE_DISTANCE = 120;
const SKELETON_ROWS = 4;

export function EmptyState({
  icon,
  title,
  text,
}: {
  icon?: ReactNode;
  title: string;
  text: string;
}) {
  return (
    <motion.div
      {...FADE_MOTION}
      className="mt-[18px] flex h-[190px] flex-col items-center justify-center gap-1.5 rounded-[14px] bg-fill-subtle px-9 text-center"
    >
      <div className="mb-1.5 flex size-11 items-center justify-center rounded-[14px] bg-fill text-text-secondary">
        {icon ?? <UsersIcon width={22} height={22} />}
      </div>
      <b className="text-title font-[600] text-text-primary">{title}</b>
      <span className="text-body leading-[1.4] font-[500] text-text-tertiary">
        {text}
      </span>
    </motion.div>
  );
}

export function SkeletonRows({ withSearch = false }: { withSearch?: boolean }) {
  return (
    <div className="flex flex-col" aria-hidden>
      {withSearch ? (
        <div className="mt-3 h-[38px] animate-pulse rounded-[12px] bg-fill" />
      ) : null}
      <div className="mt-2.5 flex flex-col gap-0.5">
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <div key={index} className="flex h-14 items-center gap-3">
            <div className="size-10 animate-pulse rounded-item bg-fill" />
            <div className="flex flex-1 flex-col gap-1.5">
              <div className="h-3.5 w-[40%] animate-pulse rounded bg-fill" />
              <div className="h-3 w-[28%] animate-pulse rounded bg-fill-subtle" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FailedState({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <motion.div
      {...FADE_MOTION}
      className="mt-[18px] flex h-[190px] flex-col items-center justify-center gap-3 rounded-[14px] bg-fill-subtle text-center"
    >
      <span className="text-label font-[600] text-text-secondary">
        {t("friends.load_failed")}
      </span>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex h-8 cursor-pointer items-center rounded-full border-0 bg-fill px-3 text-label font-[600] text-text-primary transition-colors duration-150 hover:bg-fill-strong"
      >
        {t("friends.retry")}
      </button>
    </motion.div>
  );
}

interface PersonListProps<T> {
  items: T[];
  personOf: (item: T) => FriendPerson;
  renderRow: (item: T) => ReactNode;
  status: LoadStatus;
  hasMore: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
  emptyTitle: string;
  emptyText: string;
  searchPlaceholder?: string;
}

export function PersonList<T>({
  items,
  personOf,
  renderRow,
  status,
  hasMore,
  onLoadMore,
  onRetry,
  emptyTitle,
  emptyText,
  searchPlaceholder,
}: PersonListProps<T>) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const fade = useEdgeFade();
  const shown = useMemo(
    () => items.filter((item) => matchesQuery(personOf(item), query)),
    [items, personOf, query],
  );
  const searching = query.trim().length > 0;

  useEffect(() => {
    if (searching && hasMore && status === "ready") onLoadMore();
  }, [searching, hasMore, status, items.length, onLoadMore]);

  if (status === "loading" && items.length === 0)
    return <SkeletonRows withSearch />;
  if (status === "failed" && items.length === 0) {
    return <FailedState onRetry={onRetry} />;
  }
  if (items.length === 0) {
    return <EmptyState title={emptyTitle} text={emptyText} />;
  }

  return (
    <>
      <label className="mt-3 flex h-[38px] items-center gap-2.5 rounded-[12px] bg-fill px-3 text-text-tertiary">
        <MagnifierIcon width={15} height={15} className="shrink-0" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={searchPlaceholder ?? t("friends.search")}
          spellCheck={false}
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-label font-[500] text-text-primary outline-none placeholder:text-text-tertiary"
        />
      </label>
      <div
        ref={fade.ref}
        style={fade.style}
        onScroll={(event) => {
          fade.onScroll();
          const el = event.currentTarget;
          if (
            hasMore &&
            el.scrollHeight - el.scrollTop - el.clientHeight <
              LOAD_MORE_DISTANCE
          ) {
            onLoadMore();
          }
        }}
        className="mt-2.5 -mx-2 -mb-2 max-h-[372px] overflow-y-auto"
      >
        <div className={cn("relative flex flex-col gap-0.5")}>
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((item) => renderRow(item))}
          </AnimatePresence>
          {shown.length === 0 ? (
            <motion.div
              {...FADE_MOTION}
              className="py-10 text-center text-label font-[500] text-text-tertiary"
            >
              {t("friends.empty_search")}
            </motion.div>
          ) : null}
        </div>
      </div>
    </>
  );
}

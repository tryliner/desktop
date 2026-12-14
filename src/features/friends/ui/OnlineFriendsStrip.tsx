import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { mediaUrl } from "@/shared/api";
import { useNowPlaying } from "@/shared/realtime";
import { UserAvatar } from "@/shared/ui";
import { EASE } from "../lib/motion";
import { isFriendOnline } from "../lib/presence";
import type { FriendEntry } from "../model/types";
import { useFriendsStore } from "../store/useFriendsStore";
import { personName } from "./PersonRows";

const AVATAR_SIZE = 32;
const HOVER_DELAY_MS = 120;
const MAX_WATCHED = 50;
const CARD_GAP = 12;
const PRESENCE_REFRESH_MS = 45_000;

function ActivityCard({
  entry,
  anchor,
}: {
  entry: FriendEntry;
  anchor: DOMRect;
}) {
  const { t } = useTranslation();
  const watched = useNowPlaying(entry.user.id);
  const song = watched?.status === "ready" ? watched.nowPlaying : null;
  const coverUrl = song?.track.coverUrl
    ? mediaUrl(song.track.coverUrl)
    : undefined;

  return createPortal(
    <div
      className="pointer-events-none fixed z-[300] -translate-y-1/2"
      style={{
        left: anchor.right + CARD_GAP,
        top: anchor.top + anchor.height / 2,
      }}
    >
      <motion.div
        role="tooltip"
        initial={{ opacity: 0, x: -4, scale: 0.97 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: -4, scale: 0.97 }}
        transition={{ duration: 0.14, ease: EASE }}
        className="flex w-[240px] items-center gap-3 rounded-[10px] border border-border-primary bg-bg-elevated p-2.5 select-none [[data-cover-glow=on]_&]:border-0 [[data-cover-glow=on]_&]:bg-white/60 dark:[[data-cover-glow=on]_&]:bg-black/45 [[data-cover-glow=on]_&]:backdrop-blur-[24px] [[data-cover-glow=on]_&]:backdrop-saturate-150"
      >
        {song ? (
          <>
            {coverUrl ? (
              <img
                src={coverUrl}
                alt=""
                draggable={false}
                className="size-[44px] shrink-0 rounded-[6px] bg-bg-panel object-cover"
              />
            ) : (
              <div className="size-[44px] shrink-0 rounded-[6px] bg-bg-panel" />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-px">
              <span className="truncate text-label font-[600] text-text-tertiary">
                {personName(entry.user)}
              </span>
              <span className="truncate text-title leading-tight font-[600] text-text-primary">
                {song.track.title}
              </span>
              <span className="truncate text-body leading-tight font-[500] text-text-secondary">
                {song.track.artists.map((artist) => artist.name).join(", ")}
                {song.playing ? "" : ` · ${t("now_playing.paused")}`}
              </span>
            </div>
          </>
        ) : (
          <div className="flex min-w-0 flex-1 flex-col gap-px">
            <span className="truncate text-title leading-tight font-[600] text-text-primary">
              {personName(entry.user)}
            </span>
            <span className="truncate text-body leading-tight font-[500] text-text-secondary">
              {watched?.status === "ready"
                ? t("profile.now_playing_idle")
                : t("now_playing.online")}
            </span>
          </div>
        )}
      </motion.div>
    </div>,
    document.body,
  );
}

function OnlineFriend({ entry }: { entry: FriendEntry }) {
  const { t } = useTranslation();
  const watched = useNowPlaying(entry.user.id);
  const online = isFriendOnline(entry, watched);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const open = () => {
    clear();
    timer.current = setTimeout(() => {
      const rect = ref.current?.getBoundingClientRect();
      if (rect) setAnchor(rect);
    }, HOVER_DELAY_MS);
  };
  const close = () => {
    clear();
    setAnchor(null);
  };

  useEffect(() => clear, []);
  useEffect(() => {
    if (!online) setAnchor(null);
  }, [online]);

  if (!online) return null;

  return (
    <div
      ref={ref}
      tabIndex={0}
      role="img"
      aria-label={`${personName(entry.user)}, ${t("now_playing.online")}`}
      data-no-tooltip="true"
      onMouseEnter={open}
      onMouseLeave={close}
      onFocus={open}
      onBlur={close}
      className="relative shrink-0 cursor-default rounded-item outline-none"
    >
      <UserAvatar
        user={entry.user}
        size={AVATAR_SIZE}
        className="border-0 bg-bg-panel"
      />
      <span className="pointer-events-none absolute -right-[3px] -bottom-[3px] size-[12px] rounded-full bg-bg-primary p-[2px]">
        <span className="block size-full rounded-full bg-[#34c759]" />
      </span>
      <AnimatePresence>
        {anchor ? <ActivityCard entry={entry} anchor={anchor} /> : null}
      </AnimatePresence>
    </div>
  );
}

export function OnlineFriendsStrip() {
  const friends = useFriendsStore((state) => state.friends);
  const watchedFriends = useMemo(
    () => friends.slice(0, MAX_WATCHED),
    [friends],
  );

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      if (useFriendsStore.getState().friendsStatus !== "ready") return;
      void useFriendsStore.getState().refreshPresence();
    };
    const interval = setInterval(refresh, PRESENCE_REFRESH_MS);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  if (watchedFriends.length === 0) return null;

  return (
    <div className="mb-[10px] flex max-h-[192px] w-full flex-col items-center gap-[8px] overflow-y-auto px-[6px] py-[4px] [scrollbar-width:none] empty:hidden [&::-webkit-scrollbar]:hidden">
      {watchedFriends.map((entry) => (
        <OnlineFriend key={entry.user.id} entry={entry} />
      ))}
    </div>
  );
}

import { useState, useEffect, useRef, memo, useCallback, useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Back2Line } from "@mingcute/react";
import { usePlayerState } from "@/shared/playback/usePlayerState";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import { playbackLink, usePlaybackLink } from "@/shared/playback/link";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import {
  isRadioContext,
  nextRepeatMode,
} from "@/shared/playback/engine/radioMode";
import { SongCardWithMenu } from "@/features/player";
import { useTranslation } from "@/languages";
import {
  ReorderDropPlaceholder,
  FloatingDragCard,
  showToast,
} from "@/shared/ui";
import { useListReorder } from "@/shared/hooks";
import RightDrawerHeader from "./RightDrawerHeader";
import { isReorderDragActive } from "@/shared/hooks/useListReorder";
import { RoomInviteModal } from "@/features/friends";
import QueueRoomCard, { type QueueRoomProps } from "./QueueRoomCard";
import { RoomInvitesList, type RoomLobbyProps } from "./RoomInvitesList";
import { ROOM_COLLAPSE_MOTION } from "../lib/roomMotion";
import { useQueueMotion } from "../lib/useQueueMotion";

const QUEUE_ITEM_HEIGHT = 68;
const noop = () => {};
const REMOVE_FADE_MS = 180;
const REMOVE_SHIFT_DELAY_MS = 90;
const REMOVE_SHIFT_MS = 260;
const REMOVE_MS = REMOVE_SHIFT_DELAY_MS + REMOVE_SHIFT_MS;
const CALM_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const RESTORE_FADE_DELAY_MS = REMOVE_SHIFT_MS - REMOVE_SHIFT_DELAY_MS;

interface QueueRestore {
  index: number;
  phase: "start" | "run";
}

function getQueueScrollTarget(container: HTMLDivElement, currentIndex: number) {
  return Math.max(
    0,
    Math.round(
      6 +
        currentIndex * QUEUE_ITEM_HEIGHT +
        QUEUE_ITEM_HEIGHT / 2 -
        (container.clientHeight || 500) / 2,
    ),
  );
}

const QueueList = memo(function QueueList({
  queue,
  queueLimit,
  currentIndex,
  playbackContext,
  playbackContextCover,
  scrollContainerRef,
}: {
  queue: any[];
  queueLimit: number;
  currentIndex: number;
  playbackContext: any;
  playbackContextCover: any;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
}) {
  usePlaybackLink();
  const effectiveLimit = Math.max(
    queueLimit,
    currentIndex >= 0 ? currentIndex + 25 : 0,
  );
  const visibleQueue = useMemo(
    () => queue.slice(0, effectiveLimit),
    [queue, effectiveLimit],
  );
  const rowKeys = useMemo(() => {
    const seen = new Map<string, number>();
    return visibleQueue.map((item) => {
      const count = seen.get(item.id) ?? 0;
      seen.set(item.id, count + 1);
      return `${item.id}#${count}`;
    });
  }, [visibleQueue]);

  const queueContainerRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const skipMotionRef = useQueueMotion({
    listRef: queueContainerRef,
    scrollRef: scrollContainerRef,
    rowKeys,
    rowHeight: QUEUE_ITEM_HEIGHT,
    disabled: !!reduceMotion,
  });

  const handleReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      skipMotionRef.current = true;
      playerEngine.reorderQueue(fromIndex, toIndex);
    },
    [skipMotionRef],
  );
  const locked = usePlayerStore(
    (state) => state.queueLocked || state.transportLocked,
  );
  const [removingIndex, setRemovingIndex] = useState<number | null>(null);
  const [restoring, setRestoring] = useState<QueueRestore | null>(null);
  const playRestore = useCallback(
    (index: number) => {
      if (reduceMotion) return;
      setRestoring({ index, phase: "start" });
      requestAnimationFrame(() =>
        requestAnimationFrame(() => setRestoring({ index, phase: "run" })),
      );
      window.setTimeout(() => setRestoring(null), REMOVE_MS + 60);
    },
    [reduceMotion],
  );
  const handleRemove = useCallback(
    (index: number, id: string) => {
      setRemovingIndex(index);
      window.setTimeout(
        () => {
          const track = usePlayerStore.getState().queue[index];
          skipMotionRef.current = track?.id === id;
          const undo =
            track?.id === id ? playerEngine.removeFromQueue(index) : null;
          if (track && undo) {
            showToast(t("common.removed_from_queue"), "checkmark", {
              description: track.artists
                ? `${track.title} — ${track.artists}`
                : track.title,
              action: {
                label: t("common.undo"),
                icon: <Back2Line size={14} />,
                onClick: () => {
                  skipMotionRef.current = true;
                  undo();
                  const restored = usePlayerStore.getState().queue[index];
                  if (restored?.id === id) playRestore(index);
                },
              },
            });
          }
          setRemovingIndex(null);
        },
        reduceMotion ? 0 : REMOVE_MS,
      );
    },
    [reduceMotion, t, playRestore, skipMotionRef],
  );

  const {
    isDragging,
    dragIndex,
    dropIndex,
    draggedItem,
    pointerPos,
    grabOffset,
    itemWidth,
    handleCardGrab,
  } = useListReorder<any>({
    items: visibleQueue,
    scrollContainerRef,
    listContainerRef: queueContainerRef,
    itemHeight: QUEUE_ITEM_HEIGHT,
    onReorder: handleReorder,
    edgeThreshold: QUEUE_ITEM_HEIGHT,
    maxScrollSpeed: 18,
  });

  return (
    <div
      ref={queueContainerRef}
      className="relative w-full"
      style={{ height: `${visibleQueue.length * QUEUE_ITEM_HEIGHT}px` }}
    >
      {isDragging && dropIndex !== null && (
        <div
          style={{
            position: "absolute",
            top: `${dropIndex * QUEUE_ITEM_HEIGHT}px`,
            left: 0,
            width: "100%",
            height: `${QUEUE_ITEM_HEIGHT}px`,
            pointerEvents: "none",
            zIndex: 0,
          }}
          className="px-0 py-[2px]"
        >
          <ReorderDropPlaceholder />
        </div>
      )}

      {visibleQueue.map((item, index) => {
        const isCurrent = index === currentIndex;
        const isThisDragged = isDragging && index === dragIndex;
        const isRemoving = removingIndex === index;
        const restoringHere = restoring?.index === index;
        const restoreBelow = restoring !== null && index > restoring.index;
        const restoreStart = restoring?.phase === "start";
        const hidden = isRemoving || (restoringHere && restoreStart);

        let shiftY = 0;
        if (
          isDragging &&
          dragIndex !== null &&
          dropIndex !== null &&
          index !== dragIndex
        ) {
          if (dragIndex < dropIndex) {
            if (index > dragIndex && index <= dropIndex)
              shiftY = -QUEUE_ITEM_HEIGHT;
          } else if (dragIndex > dropIndex) {
            if (index >= dropIndex && index < dragIndex)
              shiftY = QUEUE_ITEM_HEIGHT;
          }
        }
        if (removingIndex !== null && index > removingIndex)
          shiftY = -QUEUE_ITEM_HEIGHT;
        if (restoreBelow && restoreStart) shiftY = -QUEUE_ITEM_HEIGHT;

        const fade = `transform ${REMOVE_FADE_MS}ms ${CALM_EASE}, opacity ${REMOVE_FADE_MS}ms ${CALM_EASE}, filter ${REMOVE_FADE_MS}ms ${CALM_EASE}`;
        const restoreFade = `transform ${REMOVE_FADE_MS}ms ${CALM_EASE} ${RESTORE_FADE_DELAY_MS}ms, opacity ${REMOVE_FADE_MS}ms ${CALM_EASE} ${RESTORE_FADE_DELAY_MS}ms, filter ${REMOVE_FADE_MS}ms ${CALM_EASE} ${RESTORE_FADE_DELAY_MS}ms`;
        let transition: string | undefined;
        if (isDragging)
          transition = "transform 180ms cubic-bezier(0.2, 0, 0, 1)";
        else if (restoring)
          transition = restoreStart
            ? "none"
            : restoringHere
              ? restoreFade
              : restoreBelow
                ? `transform ${REMOVE_SHIFT_MS}ms ${CALM_EASE}`
                : undefined;
        else if (isRemoving) transition = fade;
        else if (removingIndex !== null)
          transition = `transform ${REMOVE_SHIFT_MS}ms ${CALM_EASE} ${REMOVE_SHIFT_DELAY_MS}ms`;

        return (
          <div
            key={rowKeys[index]}
            data-queue-row
            style={{
              position: "absolute",
              top: `${index * QUEUE_ITEM_HEIGHT}px`,
              left: 0,
              width: "100%",
              height: `${QUEUE_ITEM_HEIGHT}px`,
              transform: hidden
                ? "translateX(-6px) scale(0.98)"
                : shiftY
                  ? `translateY(${shiftY}px)`
                  : undefined,
              filter: hidden ? "blur(4px)" : undefined,
              transition,
              opacity: isThisDragged || hidden ? 0 : 1,
              zIndex: 1,
            }}
            className="px-0 py-[2px]"
          >
            <SongCardWithMenu
              id={item.id}
              title={item.title}
              artists={item.artists}
              artistId={item.artistId}
              artistList={item.artistList}
              explicit={item.explicit}
              durationMs={item.durationMs}
              coverUrl={
                item.coverUrl ??
                (item as { cover_url?: string }).cover_url ??
                ""
              }
              showReorderHandle={!locked}
              onRemoveFromQueue={
                locked || index <= currentIndex || removingIndex !== null
                  ? undefined
                  : () => handleRemove(index, item.id)
              }
              onGrabStart={
                !locked && !isDragging && removingIndex === null
                  ? (e) => handleCardGrab(index, item, e)
                  : undefined
              }
              className={`p-[8px] rounded-item transition-[background-color,opacity] duration-150 ${
                playbackLink.isMissing(item.id) ? "opacity-40" : ""
              } ${
                isCurrent ? "bg-fill" : "bg-transparent hover:bg-fill-subtle"
              }`}
              imageShape="square"
              onPlay={() => {
                if (isReorderDragActive()) return;
                void playerEngine.playTrack(
                  item,
                  queue,
                  playbackContext,
                  playbackContextCover,
                  index,
                  true,
                );
              }}
            />
          </div>
        );
      })}

      {isDragging && draggedItem && (
        <FloatingDragCard
          x={pointerPos.x}
          y={pointerPos.y}
          offsetX={grabOffset.x}
          offsetY={grabOffset.y}
          width={itemWidth}
        >
          <SongCardWithMenu
            id={draggedItem.id}
            title={draggedItem.title}
            artists={draggedItem.artists}
            artistId={draggedItem.artistId}
            artistList={draggedItem.artistList}
            explicit={draggedItem.explicit}
            durationMs={draggedItem.durationMs}
            coverUrl={
              draggedItem.coverUrl ??
              (draggedItem as { cover_url?: string }).cover_url ??
              ""
            }
            className="p-[8px] rounded-[10px] bg-bg-elevated border border-white/10"
            imageShape="square"
          />
        </FloatingDragCard>
      )}
    </div>
  );
});

interface RightDrawerProps {
  room?: QueueRoomProps | null;
  lobby?: RoomLobbyProps | null;
}

function RightDrawer({ room, lobby }: RightDrawerProps) {
  const player = usePlayerState();
  const { t } = useTranslation();
  const queueScrollRef = useRef<HTMLDivElement>(null);
  const [queueLimit, setQueueLimit] = useState(() =>
    Math.max(
      50,
      Math.ceil(
        ((player.currentIndex >= 0 ? player.currentIndex : 0) + 30) / 50,
      ) * 50,
    ),
  );
  const [isQueueScrolled, setIsQueueScrolled] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const inRoomIds = useMemo(
    () =>
      new Set(
        room
          ? [room.host.id, ...room.participants.map((person) => person.id)]
          : [],
      ),
    [room],
  );

  useEffect(() => {
    if (player.currentIndex >= 0) {
      setQueueLimit((prev) =>
        Math.max(
          prev,
          Math.min(
            player.queue.length,
            Math.ceil((player.currentIndex + 30) / 50) * 50,
          ),
        ),
      );
    }
  }, [player.currentIndex, player.queue.length]);

  const scrollQueueToCurrent = useCallback(() => {
    const container = queueScrollRef.current;
    if (!container || player.currentIndex < 0 || player.queue.length === 0)
      return;
    const targetY = getQueueScrollTarget(container, player.currentIndex);
    setIsQueueScrolled(targetY > 2);
    container.scrollTo({ top: targetY, behavior: "smooth" });
  }, [player.currentIndex, player.queue.length]);

  const queueScrollCallbackRef = useCallback((node: HTMLDivElement | null) => {
    queueScrollRef.current = node;
    const { currentIndex, queue } = playerEngine.getSnapshot();
    if (node && currentIndex >= 0 && queue.length > 0) {
      const targetY = getQueueScrollTarget(node, currentIndex);
      node.scrollTop = targetY;
      setIsQueueScrolled(targetY > 2);
    }
  }, []);

  const prevQueueTrackIdRef = useRef<string | null>(
    player.currentTrack?.id ?? null,
  );

  useEffect(() => {
    const currentId = player.currentTrack?.id ?? null;
    if (currentId !== null && currentId !== prevQueueTrackIdRef.current) {
      scrollQueueToCurrent();
    }
    prevQueueTrackIdRef.current = currentId;
  }, [player.currentTrack?.id, scrollQueueToCurrent]);

  return (
    <div className="relative flex flex-col h-full w-full overflow-hidden rounded-[14px] select-none">
      <RightDrawerHeader
        trackCount={player.queue.length}
        shuffle={player.shuffle}
        repeat={player.repeat}
        transportLocked={player.transportLocked}
        repeatLocked={player.transportLocked || !!player.room}
        canClear={
          !player.transportLocked &&
          !player.queueLocked &&
          player.queue.length > 1
        }
        onShuffleToggle={() => playerEngine.setShuffle(!player.shuffle)}
        onRepeatCycle={() =>
          playerEngine.setRepeat(
            nextRepeatMode(
              player.repeat,
              isRadioContext(player.playbackContext),
            ),
          )
        }
        onClear={() => playerEngine.clearQueue()}
        onHostRoom={lobby?.onStart}
      />

      <AnimatePresence initial={false}>
        {room ? (
          <motion.div
            key="room"
            {...ROOM_COLLAPSE_MOTION}
            className="relative z-20 shrink-0 overflow-hidden"
          >
            <div className="px-[10px] pb-[6px]">
              <QueueRoomCard
                {...room}
                coverUrl={player.currentTrack?.coverUrl}
                onInvite={() => setInviteOpen(true)}
              />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="relative z-20 shrink-0 px-[10px]">
        <RoomInvitesList
          invites={lobby?.invites ?? []}
          inRoom={!!room}
          onAccept={lobby?.onAccept ?? noop}
          onDecline={lobby?.onDecline ?? noop}
        />
      </div>

      {room?.isHost ? (
        <RoomInviteModal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          excludedIds={inRoomIds}
          invitedIds={new Set(room.pending.map((person) => person.id))}
          onInvite={room.inviteMember}
          onCancel={room.cancelInvite}
          findBusy={room.findBusy}
        />
      ) : null}

      <div className="flex-1 overflow-hidden relative z-10">
        <div
          ref={queueScrollCallbackRef}
          className="absolute inset-0 overflow-y-auto px-[10px] pt-[6px] pb-[16px]"
          style={
            isQueueScrolled
              ? {
                  maskImage:
                    "linear-gradient(to bottom, transparent 0px, black 18px, black 100%)",
                  WebkitMaskImage:
                    "linear-gradient(to bottom, transparent 0px, black 18px, black 100%)",
                  transition:
                    "mask-image 200ms ease, -webkit-mask-image 200ms ease",
                }
              : undefined
          }
          onScroll={(e) => {
            const target = e.currentTarget;
            const next = target.scrollTop > 2;
            setIsQueueScrolled((prev) => (prev === next ? prev : next));
            if (
              target.scrollHeight - target.scrollTop <=
              target.clientHeight * 1.5
            ) {
              setQueueLimit((prev) => Math.min(prev + 50, player.queue.length));
            }
          }}
        >
          {player.queue.length > 0 ? (
            <QueueList
              queue={player.queue}
              queueLimit={queueLimit}
              currentIndex={player.currentIndex}
              playbackContext={player.playbackContext}
              playbackContextCover={player.playbackContextCover}
              scrollContainerRef={queueScrollRef}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-text-tertiary text-label">
              {t("player.queue_empty")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(RightDrawer);

import { useCallback, useEffect, useState } from "react";
import PlayIcon from "~icons/ph/play-fill";
import { useShallow } from "zustand/react/shallow";
import { personName } from "@/features/friends";
import { selectWaitingShares, useSharesStore } from "@/features/share";
import { useTranslation } from "@/languages";
import { usePlayerStore } from "@/shared/playback/engine/playerEngine";
import { useIsTrackLiked } from "@/shared/library/useIsTrackLiked";
import {
  TOAST_PERSISTENT,
  dismissToast,
  showToast,
  type ToastAction,
} from "@/shared/ui";
import { useShareActions } from "../model/useShareActions";
import { ShareCover, ShareFaces } from "./ShareCover";
import { SharePile } from "./SharePile";

const TOAST_ID = "shares";

function useFoldAway(active: boolean, fold: () => void) {
  useEffect(() => {
    if (!active) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest?.("[data-toast]")) fold();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      fold();
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [active, fold]);
}

export function ShareToastBridge() {
  const { t, locale } = useTranslation();
  const shares = useSharesStore(useShallow(selectWaitingShares));
  const freshId = useSharesStore((state) => state.freshId);
  const locked = usePlayerStore((state) => state.transportLocked);
  const { open, enqueue, keep } = useShareActions();
  const [wantsAll, setWantsAll] = useState(false);
  const newest = shares[0];
  const liked = useIsTrackLiked(newest?.itemId);
  const isPile = shares.length > 1;

  if (wantsAll && !isPile) setWantsAll(false);
  const fold = useCallback(() => setWantsAll(false), []);
  useFoldAway(wantsAll, fold);

  useEffect(() => {
    if (!newest) {
      dismissToast(TOAST_ID);
      return;
    }

    const isTrack = newest.kind === "track";
    const sameSender = shares.every(
      ({ actor }) => actor.id === newest.actor.id,
    );
    const base = {
      id: TOAST_ID,
      duration: TOAST_PERSISTENT,
      panel: wantsAll ? <SharePile /> : undefined,
      onDismiss: () => {
        const store = useSharesStore.getState();
        if (selectWaitingShares(store).length > 1) store.tuckAll();
        else store.closeAll();
      },
    };

    if (isPile && !sameSender && freshId !== newest.id) {
      const message = t("share.pile", { count: shares.length });
      const senders = [...new Set(shares.map(({ actor }) => actor.id))];
      showToast(message, {
        ...base,
        look: [message.replace(/\d/g, "#"), ...senders.slice(0, 3)].join(" "),
        icon: <ShareFaces shares={shares} />,
        actions: [
          {
            label: t("share.look"),
            primary: true,
            keep: true,
            onClick: () => setWantsAll(true),
          },
        ],
      });
      return;
    }

    const lead: ToastAction[] = [];
    if (isTrack && locked) {
      if (!liked) {
        lead.push({
          label: t("share.keep"),
          keep: true,
          onClick: () => keep(newest),
        });
      }
    } else {
      lead.push({
        label: t(isTrack ? "share.listen" : "share.open"),
        icon: isTrack ? <PlayIcon width={13} height={13} /> : undefined,
        primary: true,
        keep: true,
        onClick: () => open(newest),
      });
    }
    if (isPile) {
      lead.push({
        label: t("share.show_all"),
        keep: true,
        onClick: () => setWantsAll(true),
      });
    } else if (isTrack && !locked) {
      lead.push({
        label: t("share.queue"),
        keep: true,
        onClick: () => void enqueue(newest),
      });
    }

    const name = personName(newest.actor) || t("notifications.someone");
    const tail = isPile
      ? t("share.and_more", { count: shares.length - 1 })
      : isTrack && locked
        ? t("share.host_plays")
        : t(`share.kind_${newest.kind}`).toLocaleLowerCase(locale);

    showToast(newest.title, {
      ...base,
      look: `${newest.id}:${newest.createdAt}`,
      description: `${name} · ${tail}`,
      art: <ShareCover share={newest} size={34} face={16} />,
      actions: lead,
    });
  }, [
    shares,
    newest,
    isPile,
    freshId,
    locked,
    liked,
    wantsAll,
    t,
    locale,
    open,
    enqueue,
    keep,
  ]);

  return null;
}

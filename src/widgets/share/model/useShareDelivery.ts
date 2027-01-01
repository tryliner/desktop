import { useCallback, useEffect, useRef, useState } from "react";
import { usePlaylistVisibility } from "@/entities/playlist";
import { personName, type FriendEntry } from "@/features/friends";
import { useTranslation } from "@/languages";
import { api, ApiError } from "@/shared/api";
import type { SharedItem } from "@/shared/api/endpoints/shares";
import { showToast } from "@/shared/ui";
import { buildShareUrl } from "@/shared/utils/share";

export type DeliveryMark = "sending" | "sent" | "failed" | "stranger";
export type SharePhase =
  "pick" | "private" | "sending" | "missed" | "strangers" | "sent";
export type CopyTarget = "item" | "invite";
type Intent = "send" | "copy";
type Refusal = "closed" | "cannot";

const SENT_LINGER_MS = 1000;
const COPIED_LINGER_MS = 1800;
const NAMES_SHOWN = 3;

const REFUSAL_CODES: Record<string, Refusal> = {
  SHARE_ITEM_PRIVATE: "closed",
  SHARE_ITEM_NOT_FOUND: "cannot",
};

export function useShareDelivery({
  item,
  startsPrivate,
  open,
  onClose,
}: {
  item: SharedItem;
  startsPrivate: boolean;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { changeVisibility } = usePlaylistVisibility();
  const [phase, setPhase] = useState<SharePhase>("pick");
  const [marks, setMarks] = useState<Record<string, DeliveryMark>>({});
  const [refused, setRefused] = useState<Refusal | null>(null);
  const [isPrivate, setIsPrivate] = useState(startsPrivate);
  const [intent, setIntent] = useState<Intent>("send");
  const [publishing, setPublishing] = useState(false);
  const [publishFailed, setPublishFailed] = useState(false);
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [manualUrl, setManualUrl] = useState<string | null>(null);
  const openRef = useRef(open);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    openRef.current = open;
    return () => {
      openRef.current = false;
    };
  }, [open]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const later = useCallback((run: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
  }, []);

  const deliver = async (
    recipients: FriendEntry[],
    startMarks: Record<string, DeliveryMark>,
  ) => {
    const targets = recipients.filter(({ user }) => {
      const mark = startMarks[user.id];
      return mark !== "sent" && mark !== "stranger";
    });
    const results: Record<string, DeliveryMark> = { ...startMarks };
    const mark = (id: string, next: DeliveryMark) => {
      results[id] = next;
      setMarks((current) => ({ ...current, [id]: next }));
    };
    let refusal: string | undefined;
    setPhase("sending");
    await Promise.all(
      targets.map(async ({ user }) => {
        mark(user.id, "sending");
        try {
          await api.sendShare(user.id, item);
          mark(user.id, "sent");
        } catch (error) {
          const code = error instanceof ApiError ? error.code : undefined;
          if (code && code in REFUSAL_CODES) refusal = code;
          mark(user.id, code === "NOT_FRIENDS" ? "stranger" : "failed");
        }
      }),
    );

    const reached = recipients.filter(
      ({ user }) => results[user.id] === "sent",
    );
    const failed = recipients.some(({ user }) => results[user.id] === "failed");
    const strangers = recipients.some(
      ({ user }) => results[user.id] === "stranger",
    );

    if (!openRef.current) {
      if (failed || reached.length === 0) {
        showToast(t("share.failed"), "error");
        return;
      }
      const names = reached
        .slice(0, NAMES_SHOWN)
        .map(({ user }) => personName(user))
        .join(", ");
      const rest = reached.length - NAMES_SHOWN;
      showToast(
        rest > 0
          ? t("share.sent_more", { names, count: rest })
          : t("share.sent_names", { names }),
        "checkmark",
      );
      return;
    }

    if (refusal) {
      setMarks({});
      if (refusal === "SHARE_ITEM_PRIVATE" && startsPrivate) {
        setIsPrivate(true);
        setIntent("send");
        setPhase("private");
      } else {
        setRefused(REFUSAL_CODES[refusal]!);
        setPhase("pick");
      }
      return;
    }
    if (failed || strangers) {
      setPhase(failed ? "missed" : "strangers");
      return;
    }
    setPhase("sent");
    later(() => {
      if (openRef.current) onClose();
    }, SENT_LINGER_MS);
  };

  const ask = (next: Intent) => {
    setIntent(next);
    setPublishFailed(false);
    setPhase("private");
  };

  const send = (recipients: FriendEntry[]) => {
    if (recipients.length === 0 || phase === "sending" || publishing) return;
    if (isPrivate) ask("send");
    else void deliver(recipients, marks);
  };

  const write = async (url: string, target: CopyTarget) => {
    try {
      await navigator.clipboard.writeText(url);
      setManualUrl(null);
      setCopied(target);
      later(() => setCopied(null), COPIED_LINGER_MS);
    } catch {
      setManualUrl(url);
    }
  };

  const copyItem = () => {
    if (isPrivate) ask("copy");
    else void write(buildShareUrl(item.kind, item.itemId), "item");
  };

  const copyInvite = (username: string) =>
    void write(buildShareUrl("profile", username), "invite");

  const publish = async (recipients: FriendEntry[]) => {
    if (publishing) return;
    setPublishing(true);
    setPublishFailed(false);
    const done = await changeVisibility(item.itemId, true, { quiet: true });
    setPublishing(false);
    if (!done) {
      setPublishFailed(true);
      return;
    }
    setIsPrivate(false);
    if (!openRef.current) return;
    if (intent === "send") {
      await deliver(recipients, marks);
    } else {
      setPhase("pick");
      await write(buildShareUrl(item.kind, item.itemId), "item");
    }
  };

  return {
    phase,
    marks,
    refused,
    intent,
    publishing,
    publishFailed,
    copied,
    manualUrl,
    send,
    copyItem,
    copyInvite,
    publish,
    backToPick: () => setPhase("pick"),
  };
}

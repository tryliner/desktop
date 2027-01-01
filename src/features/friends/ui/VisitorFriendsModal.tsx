import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
import { useSync, useWatch } from "@/shared/realtime/useSync";
import { showToast } from "@/shared/ui";
import type {
  FriendPerson,
  FriendRelation,
  VisitorFriendEntry,
} from "../model/types";
import { FriendsModalShell } from "./FriendsModalShell";
import { PersonList, type LoadStatus } from "./PersonList";
import { VisitorRow } from "./PersonRows";

interface VisitorFriendsModalProps {
  open: boolean;
  profileRef: string;
  ownerName: string;
  onClose: () => void;
  onOpenProfile: (person: FriendPerson) => void;
}

const PAGE = 50;
const personOfEntry = (entry: VisitorFriendEntry) => entry.user;

export function VisitorFriendsModal({
  open,
  profileRef,
  ownerName,
  onClose,
  onOpenProfile,
}: VisitorFriendsModalProps) {
  const { t } = useTranslation();
  const [entries, setEntries] = useState<VisitorFriendEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const loadingMore = useRef(false);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const page = await api.listProfileFriends(profileRef, { limit: PAGE });
      setEntries(page.items);
      setTotal(page.total);
      setCursor(page.nextCursor);
      setStatus("ready");
    } catch {
      setStatus("failed");
    }
  }, [profileRef]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const loaded = useRef(0);
  loaded.current = entries.length;
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    const run = ++latest.current;
    const people = new Map<string, VisitorFriendEntry>();
    let next: string | null = null;
    let count = 0;
    try {
      do {
        const page = await api.listProfileFriends(profileRef, {
          limit: PAGE,
          ...(next ? { cursor: next } : {}),
        });
        if (run !== latest.current) return;
        for (const entry of page.items) people.set(entry.user.id, entry);
        next = page.nextCursor;
        count = page.total;
      } while (next && people.size < loaded.current);
    } catch {
      return;
    }
    setEntries([...people.values()]);
    setTotal(count);
    setCursor(next);
    setStatus("ready");
  }, [profileRef]);
  useEffect(
    () => () => {
      latest.current += 1;
    },
    [open, profileRef],
  );
  useWatch("profile", open ? profileRef : null, () => void refresh());
  useSync("friends", () => (open ? refresh() : undefined));

  const loadMore = useCallback(async () => {
    if (!cursor || loadingMore.current) return;
    loadingMore.current = true;
    try {
      const page = await api.listProfileFriends(profileRef, {
        limit: PAGE,
        cursor,
      });
      setEntries((current) => {
        const known = new Set(current.map((entry) => entry.user.id));
        return [
          ...current,
          ...page.items.filter((entry) => !known.has(entry.user.id)),
        ];
      });
      setCursor(page.nextCursor);
    } catch {
      setCursor(cursor);
    } finally {
      loadingMore.current = false;
    }
  }, [cursor, profileRef]);

  const relate = useCallback((userId: string, friendship: FriendRelation) => {
    setEntries((current) =>
      current.map((entry) =>
        entry.user.id === userId ? { ...entry, friendship } : entry,
      ),
    );
  }, []);

  const act = useCallback(
    async (
      userId: string,
      before: FriendRelation | null,
      optimistic: FriendRelation,
      run: () => Promise<FriendRelation>,
    ) => {
      relate(userId, optimistic);
      try {
        relate(userId, await run());
      } catch {
        relate(userId, before ?? "none");
        showToast(t("friends.action_failed"), "error");
      }
    },
    [relate, t],
  );

  const add = useCallback(
    (userId: string) =>
      act(userId, "none", "sent", async () => {
        const answer = await api.sendFriendRequest(userId);
        return answer.status === "friends" ? "friends" : "sent";
      }),
    [act],
  );

  const accept = useCallback(
    (userId: string) =>
      act(userId, "received", "friends", async () => {
        await api.acceptFriendRequest(userId);
        return "friends";
      }),
    [act],
  );

  return (
    <FriendsModalShell
      open={open}
      onClose={onClose}
      title={t("friends.visitor_title", { name: ownerName })}
      count={total}
    >
      <PersonList
        items={entries}
        personOf={personOfEntry}
        renderRow={(entry) => (
          <VisitorRow
            key={entry.user.id}
            entry={entry}
            onAdd={add}
            onAccept={accept}
            onOpen={onOpenProfile}
          />
        )}
        status={status}
        hasMore={cursor !== null}
        onLoadMore={loadMore}
        onRetry={load}
        emptyTitle={t("friends.empty_visitor")}
        emptyText=""
      />
    </FriendsModalShell>
  );
}

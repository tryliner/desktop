import { useEffect, useState } from "react";
import {
  FriendsModalShell,
  PersonList,
  SendRow,
  useFriendsStore,
  type SendState,
} from "@/features/friends";
import { useTranslation } from "@/languages";
import { api, ApiError } from "@/shared/api";
import type { SharedItem } from "@/shared/api/endpoints/shares";
import { showToast } from "@/shared/ui";
import { useShareStore } from "@/shared/share/shareStore";

const REFUSALS: Record<string, string> = {
  SHARE_ITEM_PRIVATE: "friends.share_private",
  SHARE_ITEM_NOT_FOUND: "friends.share_unavailable",
};

const personOfEntry = <T,>(entry: { user: T }) => entry.user;

function ShareRecipients({ item }: { item: SharedItem }) {
  const { t } = useTranslation();
  const state = useFriendsStore();
  const [sent, setSent] = useState<Record<string, SendState>>({});

  const mark = (userId: string, next: SendState) =>
    setSent((current) => ({ ...current, [userId]: next }));

  const send = (userId: string) => {
    mark(userId, "sending");
    api.sendShare(userId, item).then(
      () => mark(userId, "sent"),
      (error: unknown) => {
        mark(userId, "idle");
        const code = error instanceof ApiError ? error.code : undefined;
        showToast(t(REFUSALS[code ?? ""] ?? "friends.action_failed"), "error");
      },
    );
  };

  return (
    <PersonList
      items={state.friends}
      personOf={personOfEntry}
      renderRow={(entry) => (
        <SendRow
          key={entry.user.id}
          entry={entry}
          state={sent[entry.user.id] ?? "idle"}
          onSend={send}
        />
      )}
      status={state.friendsStatus}
      hasMore={state.friendsCursor !== null}
      onLoadMore={state.loadMoreFriends}
      onRetry={state.load}
      emptyTitle={t("friends.empty_friends_title")}
      emptyText={t("share.empty_text")}
    />
  );
}

export function ShareModal() {
  const { t } = useTranslation();
  const open = useShareStore((state) => state.open);
  const item = useShareStore((state) => state.item);
  const close = useShareStore((state) => state.close);

  useEffect(() => {
    if (open) void useFriendsStore.getState().load();
  }, [open]);

  if (!item) return null;

  return (
    <FriendsModalShell
      open={open}
      onClose={close}
      title={t("common.link_copied")}
    >
      <p className="m-0 mt-1.5 truncate text-body font-[500] text-text-tertiary">
        {item.subtitle ? `${item.title} — ${item.subtitle}` : item.title}
      </p>
      <ShareRecipients key={`${item.kind}:${item.itemId}`} item={item} />
    </FriendsModalShell>
  );
}

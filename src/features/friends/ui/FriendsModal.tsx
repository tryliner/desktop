import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { showToast } from "@/shared/ui";
import { FADE_MOTION } from "../lib/motion";
import type { FriendPerson, FriendsTab } from "../model/types";
import { friendsEvents, useFriendsStore } from "../store/useFriendsStore";
import { FriendsModalShell } from "./FriendsModalShell";
import { FriendsTabs } from "./FriendsTabs";
import { PersonList } from "./PersonList";
import { FriendRow } from "./PersonRows";
import { RequestsPane } from "./RequestsPane";

interface FriendsModalProps {
  open: boolean;
  initialTab: FriendsTab;
  onClose: () => void;
  onChanged: () => void;
  onOpenProfile: (person: FriendPerson) => void;
}

const PRESENCE_REFRESH_MS = 20_000;
const WATCH_LIMIT = 20;

const personOfEntry = (entry: { user: FriendPerson }) => entry.user;

export function FriendsModal({
  open,
  initialTab,
  onClose,
  onChanged,
  onOpenProfile,
}: FriendsModalProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<FriendsTab>(initialTab);
  const state = useFriendsStore();

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    void useFriendsStore.getState().load();
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => {
      void useFriendsStore.getState().refreshPresence();
    }, PRESENCE_REFRESH_MS);
    return () => clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    friendsEvents.onActionFailed = () =>
      showToast(t("friends.action_failed"), "error");
    friendsEvents.onChanged = onChanged;
    return () => {
      friendsEvents.onActionFailed = () => {};
      friendsEvents.onChanged = () => {};
    };
  }, [open, t, onChanged]);

  return (
    <FriendsModalShell
      open={open}
      onClose={onClose}
      title={t("friends.title")}
      count={state.friendsTotal}
    >
      <FriendsTabs
        tab={tab}
        onChange={setTab}
        friendsTotal={state.friendsTotal}
        incomingTotal={state.incomingTotal}
      />
      <div className="-mx-2 -mb-2 px-2 pb-2 overflow-hidden">
        <motion.div key={tab} {...FADE_MOTION}>
          {tab === "friends" ? (
            <PersonList
              items={state.friends}
              personOf={personOfEntry}
              renderRow={(entry) => (
                <FriendRow
                  key={entry.user.id}
                  entry={entry}
                  live={state.friends.indexOf(entry) < WATCH_LIMIT}
                  onRemove={state.remove}
                  onOpen={onOpenProfile}
                />
              )}
              status={state.friendsStatus}
              hasMore={state.friendsCursor !== null}
              onLoadMore={state.loadMoreFriends}
              onRetry={state.load}
              emptyTitle={t("friends.empty_friends_title")}
              emptyText={t("friends.empty_friends_text")}
            />
          ) : (
            <RequestsPane
              incoming={state.incoming}
              outgoing={state.outgoing}
              status={state.requestsStatus}
              onAccept={state.accept}
              onDecline={state.decline}
              onCancel={state.cancel}
              onOpen={onOpenProfile}
              onRetry={state.load}
            />
          )}
        </motion.div>
      </div>
    </FriendsModalShell>
  );
}

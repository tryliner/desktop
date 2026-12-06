import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LinerBadges } from "@/entities/badge";
import { useTranslation } from "@/languages";
import { api, ApiError } from "@/shared/api";
import { showToast } from "@/shared/ui";
import { buildShareUrl } from "@/shared/utils/share";
import { requestOpenProfile } from "@/shared/utils/openProfile";
import { VisitorFriendsModal, useFriendsStore } from "@/features/friends";
import { useNotificationsStore } from "@/features/notifications";
import type { ApiProfileFriendship } from "@/shared/contracts";
import { layoutFromView, moduleFromApi } from "../api/profileModules";
import type {
  ProfileCard,
  ProfileFriendship,
  ProfileModule,
} from "../model/types";
import ProfileModal from "./ProfileModal";

type ProfileViewAnswer = Awaited<ReturnType<typeof api.getProfile>>;

interface SharedProfileModalProps {
  /** the username a share link named; null closes the modal smoothly */
  username: string | null;
  onClose: () => void;
}

/** the profile card of a view the api answered, as a visitor sees it */
function cardFromView(view: ProfileViewAnswer): ProfileCard {
  const { user } = view;
  const cards = [...(view.columns ?? []).flat(), ...(view.hidden ?? []).flat()];
  const modules = cards
    .filter(Boolean)
    .map((module) => moduleFromApi(module))
    .filter((module): module is ProfileModule => Boolean(module));
  const badges = user.badges ?? [];
  return {
    userId: user.id,
    displayName: user.displayName || user.username || "",
    username: user.username ?? "",
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    ...(badges.length > 0 ? { badge: <LinerBadges badges={badges} /> } : {}),
    ...(user.discord
      ? { links: { discord: `@${user.discord.username}` } }
      : {}),
    modules,
    moduleLayout: layoutFromView(view),
  };
}

const EMPTY_PROFILE: ProfileCard = {
  displayName: "",
  username: "",
  avatarUrl: null,
};

/**
 * Someone else's profile opened from a share link (`liner://profile?id=<username>`): the same
 * modal as the owner's, read only. A username nobody has, or a read that fails, says so in a toast
 * and closes.
 */
export default function SharedProfileModal({
  username,
  onClose,
}: SharedProfileModalProps) {
  const { t } = useTranslation();
  const [view, setView] = useState<ProfileViewAnswer | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  // read inside the load only: a new language or a new close handler must not read the profile again
  const latest = useRef({ t, onClose });
  latest.current = { t, onClose };

  useEffect(() => {
    if (!username) {
      setFriendsOpen(false);
      return;
    }
    let alive = true;
    api
      .getProfile(username)
      .then((next) => {
        if (alive) {
          setView(next);
          setLoadedFor(username);
        }
      })
      .catch((error: unknown) => {
        if (!alive) return;
        const missing = error instanceof ApiError && error.status === 404;
        showToast(
          latest.current.t(
            missing ? "profile.not_found" : "profile.open_failed",
          ),
          "error",
        );
        latest.current.onClose();
      });
    return () => {
      alive = false;
    };
  }, [username]);

  const [friendship, setFriendship] = useState<ApiProfileFriendship | null>(
    null,
  );
  const [friendCount, setFriendCount] = useState(0);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const state = useRef({ view, friendship, friendCount });
  state.current = { view, friendship, friendCount };

  useEffect(() => {
    setFriendship(view?.friendship ?? null);
    setFriendCount(view?.friends?.count ?? 0);
    setFriendsOpen(false);
  }, [view]);

  const change = useCallback(
    async (
      optimistic: ApiProfileFriendship,
      countDelta: number,
      task: () => Promise<ApiProfileFriendship | void>,
    ) => {
      const before = state.current;
      setFriendship(optimistic);
      setFriendCount((count) => Math.max(0, count + countDelta));
      try {
        const result = await task();
        if (result) {
          setFriendship(result);
          if (result.status === "friends" && optimistic.status !== "friends") {
            setFriendCount((count) => count + 1);
          }
        }
        const actorId = before.view?.user.id;
        if (actorId) {
          void useNotificationsStore.getState().closeForActor(actorId);
        }
        void useFriendsStore.getState().load();
      } catch {
        setFriendship(before.friendship);
        setFriendCount(before.friendCount);
        showToast(latest.current.t("friends.action_failed"), "error");
      }
    },
    [],
  );

  const controls = useMemo<ProfileFriendship | undefined>(() => {
    if (!view || view.isOwner || !friendship) return undefined;
    const id = view.user.id;
    const decline = () =>
      change({ status: "none" }, 0, () => api.cancelFriendRequest(id));
    switch (friendship.status) {
      case "none":
        return {
          status: "none",
          onAdd: () =>
            change({ status: "sent" }, 0, async () => {
              const answer = await api.sendFriendRequest(id);
              return answer.status === "friends"
                ? { status: "friends", since: answer.since }
                : { status: "sent" };
            }),
        };
      case "sent":
        return { status: "sent", onCancel: decline };
      case "received":
        return {
          status: "received",
          onAccept: () =>
            change(
              { status: "friends", since: new Date().toISOString() },
              1,
              async () => {
                const answer = await api.acceptFriendRequest(id);
                return { status: "friends", since: answer.since };
              },
            ),
          onDecline: decline,
        };
      case "friends":
        return {
          status: "friends",
          since: friendship.since,
          onRemove: () =>
            change({ status: "none" }, -1, () => api.removeFriend(id)),
        };
    }
  }, [view, friendship, change]);

  const profile = useMemo(() => (view ? cardFromView(view) : null), [view]);

  const shareUsername = view?.user.username;
  const shareProfile = useMemo(
    () =>
      shareUsername && navigator.clipboard
        ? () => {
            void navigator.clipboard
              .writeText(buildShareUrl("profile", shareUsername))
              .then(() =>
                showToast(latest.current.t("common.link_copied"), "checkmark"),
              )
              .catch(() =>
                showToast(latest.current.t("profile.share_failed"), "error"),
              );
          }
        : undefined,
    [shareUsername],
  );
  const isOpen = Boolean(username);
  const isLoading = isOpen && (!view || !profile || loadedFor !== username);

  if (!isOpen && !profile) return null;

  return (
    <>
      <ProfileModal
        open={isOpen}
        loading={isLoading}
        onClose={onClose}
        profile={isLoading ? EMPTY_PROFILE : (profile ?? EMPTY_PROFILE)}
        isOwner={false}
        modulesStatus={isLoading ? "loading" : "ready"}
        friends={
          isLoading
            ? undefined
            : {
                count: friendCount,
                preview: view?.friends?.preview ?? [],
              }
        }
        friendship={isLoading ? undefined : controls}
        onShare={isLoading ? undefined : shareProfile}
        onOpenFriends={isLoading ? undefined : () => setFriendsOpen(true)}
      />
      {view && profile && !isLoading ? (
        <VisitorFriendsModal
          open={friendsOpen}
          profileRef={view.user.id}
          ownerName={profile.displayName || profile.username || ""}
          onClose={() => setFriendsOpen(false)}
          onOpenProfile={(person) => {
            if (!person.username) return;
            setFriendsOpen(false);
            requestOpenProfile(person.username);
          }}
        />
      ) : null}
    </>
  );
}

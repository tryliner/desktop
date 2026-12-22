import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuthStore } from "@/entities/session";
import { useMyBadges } from "@/features/discord";
import { LinerBadges } from "@/entities/badge";
import type { ProfileBadge } from "@/shared/contracts";
import type { PublicUser } from "@/entities/user";
import { useTranslation } from "@/languages";
import { api, type ProfileIdentityFields } from "@/shared/api";
import { showToast, UserAvatar } from "@/shared/ui";
import { openShare } from "@/shared/share/shareStore";
import {
  onOpenOwnProfileRequest,
  requestOpenProfile,
} from "@/shared/utils/openProfile";
import { FriendsModal, type FriendsTab } from "@/features/friends";
import type { ProfileCard, ProfileModule } from "../model/types";
import { cardFromIdentity, saveMyProfile } from "../api/saveMyProfile";
import { useMyProfile } from "../api/useMyProfile";
import { useModuleControls } from "./pickers/useModuleControls";
import ProfileModal from "./ProfileModal";

function ownProfile(
  user: PublicUser,
  identity: ProfileIdentityFields | null,
  apiModules: ProfileModule[] | null,
  badges: ProfileBadge[],
): ProfileCard {
  const username = user.username ?? "";
  return {
    ...(badges.length > 0 ? { badge: <LinerBadges badges={badges} /> } : {}),
    displayName: user.displayName || username || emailName(user.email),
    username,
    avatarUrl: user.avatarUrl ?? null,
    ...(identity ? cardFromIdentity(identity) : {}),
    modules: apiModules ?? [],
  };
}

function emailName(email: string | undefined): string {
  return email?.split("@")[0]?.trim() ?? "";
}

export default function ProfileModalTestButton() {
  const user = useAuthStore((state) => state.user);
  return user ? <OwnProfileButton user={user} /> : null;
}

function OwnProfileButton({ user }: { user: PublicUser }) {
  const { t } = useTranslation();
  const badges = useMyBadges();
  const [open, setOpen] = useState(false);
  const [friendsTab, setFriendsTab] = useState<FriendsTab | null>(null);
  const [local, setLocal] = useState<Partial<ProfileCard>>({});

  useEffect(() => onOpenOwnProfileRequest(() => setOpen(true)), []);

  const mine = useMyProfile(user.id, open);
  const controls = useModuleControls(mine);
  const { identity, reload } = mine;
  const loadIdentity = useCallback(() => void reload(true), [reload]);
  useEffect(() => setLocal({}), [identity]);
  const prefetchProfile = useCallback(() => {
    if (mine.status === "loading") void reload();
  }, [mine.status, reload]);

  const profile = useMemo(
    () => ({
      ...ownProfile(user, identity, mine.modules, badges),
      live: "own" as const,
      ...local,
      moduleLayout: mine.layout,
    }),
    [user, identity, mine.modules, badges, mine.layout, local],
  );

  const username = profile.username;
  const shareProfile = useMemo(
    () =>
      username && navigator.clipboard
        ? () =>
            openShare(
              {
                kind: "profile",
                itemId: username,
                title: profile.displayName || username,
                subtitle: `@${username}`,
              },
              t("profile.share_failed"),
            )
        : undefined,
    [username, profile.displayName, t],
  );

  const connectDiscord = useCallback(() => {
    api
      .connectAccount("discord")
      .then(({ authorizeUrl }) => {
        window.open(authorizeUrl, "_blank", "noopener,noreferrer");
        window.addEventListener("focus", loadIdentity, { once: true });
      })
      .catch(() => showToast(t("profile.edit.errors.discord_failed"), "error"));
  }, [loadIdentity, t]);

  return (
    <>
      <button
        type="button"
        aria-label={t("profile.title")}
        onPointerEnter={prefetchProfile}
        onFocus={prefetchProfile}
        onClick={() => setOpen(true)}
        className="flex h-[40px] w-[40px] shrink-0 cursor-pointer overflow-hidden rounded-control border-0 bg-bg-elevated p-0 select-none active:scale-[0.96] transition-transform duration-100"
      >
        <UserAvatar
          user={profile}
          size={40}
          className="rounded-control border-0"
        />
      </button>
      <ProfileModal
        open={open}
        onClose={() => setOpen(false)}
        profile={profile}
        isOwner
        onSaveProfile={async (changes, _draft, files) => {
          const saved = await saveMyProfile(changes, files);
          const { displayName, username, avatarUrl } = saved;
          useAuthStore.getState().patchUser({
            ...(displayName !== undefined ? { displayName } : {}),
            ...(username !== undefined ? { username } : {}),
            ...(avatarUrl !== undefined ? { avatarUrl } : {}),
          });
          setLocal((prev) => ({ ...prev, ...saved }));
          loadIdentity();
        }}
        discord={identity?.discord ?? null}
        onConnectDiscord={connectDiscord}
        onShare={shareProfile}
        onModuleLayoutChange={mine.saveLayout}
        onRetryModule={mine.retryModule}
        cardMenu={controls.cardMenu}
        onConfigureModule={controls.onConfigure}
        modulesStatus={mine.status}
        onRetryProfile={mine.retryLoad}
        friends={mine.friends}
        incomingRequests={mine.incomingRequests}
        onOpenFriends={setFriendsTab}
      />
      <FriendsModal
        open={friendsTab !== null}
        initialTab={friendsTab ?? "friends"}
        onClose={() => {
          setFriendsTab(null);
          loadIdentity();
        }}
        onChanged={loadIdentity}
        onOpenProfile={(person) => {
          if (!person.username) return;
          setFriendsTab(null);
          setOpen(false);
          requestOpenProfile(person.username);
        }}
      />
      {controls.dialogs}
    </>
  );
}

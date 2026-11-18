import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuthStore } from "@/features/auth";
import { useMyBadges } from "@/features/discord";
import { LinerBadges } from "@/entities/badge";
import type { ProfileBadge } from "@/shared/contracts";
import type { PublicUser } from "@/entities/user";
import { useTranslation } from "@/languages";
import {
  api,
  type PlanFeature,
  type ProfileIdentityFields,
} from "@/shared/api";
import { showToast, UserAvatar } from "@/shared/ui";
import type { ProfileCard, ProfileModule } from "../model/types";
import { cardFromIdentity, saveMyProfile } from "../api/saveMyProfile";
import { useMyProfile } from "../api/useMyProfile";
import { useModuleControls } from "./pickers/useModuleControls";
import ProfileModal from "./ProfileModal";

/**
 * the real identity card (`/v1/me`, `/v1/me/profile`) and the real modules once they load
 * (`/v1/profiles/:ref`), without friends or a badge (the api has neither yet)
 */
function ownProfile(
  user: PublicUser,
  identity: ProfileIdentityFields | null,
  apiModules: ProfileModule[] | null,
  badges: ProfileBadge[],
): ProfileCard {
  const username = user.username ?? "";
  return {
    // the owner looking at their own profile is online
    online: true,
    ...(badges.length > 0
      ? { badge: <LinerBadges badges={badges} size={24} /> }
      : {}),
    // a few old accounts have neither a name nor a username: the email's name stands in
    displayName: user.displayName || username || emailName(user.email),
    username,
    avatarUrl: user.avatarUrl ?? null,
    bannerUrl: user.bannerUrl ?? null,
    ...(identity ? cardFromIdentity(identity) : {}),
    modules: apiModules ?? [],
  };
}

/** the part of an email before the `@`, for an account with no name at all */
function emailName(email: string | undefined): string {
  return email?.split("@")[0]?.trim() ?? "";
}

/** the signed-in user's own profile; nothing while signed out */
export default function ProfileModalTestButton() {
  const user = useAuthStore((state) => state.user);
  return user ? <OwnProfileButton user={user} /> : null;
}

function OwnProfileButton({ user }: { user: PublicUser }) {
  const { t } = useTranslation();
  const badges = useMyBadges();
  const [open, setOpen] = useState(false);
  const [local, setLocal] = useState<Partial<ProfileCard>>({});
  // what the plan opens now (the api may open Plus profile features to everyone); null: unknown
  const [features, setFeatures] = useState<PlanFeature[] | null>(null);
  const locked = (feature: PlanFeature) =>
    features !== null && !features.includes(feature);

  const mine = useMyProfile(user.id, open);
  const controls = useModuleControls(mine);
  const { identity, reload } = mine;
  const loadIdentity = useCallback(() => void reload(), [reload]);

  // whether the banner and the theme are open (Plus)
  useEffect(() => {
    if (!open) return;
    api
      .getMyPlan()
      .then((answer) => setFeatures(answer.features))
      .catch(() => {});
  }, [open]);

  const profile = useMemo(
    () => ({
      ...ownProfile(user, identity, mine.modules, badges),
      ...local,
      moduleLayout: mine.layout,
    }),
    [user, identity, mine.modules, badges, mine.layout, local],
  );

  const connectDiscord = useCallback(() => {
    api
      .connectAccount("discord")
      .then(({ authorizeUrl }) => {
        window.open(authorizeUrl, "_blank", "noopener,noreferrer");
        // the account shows up once the user is back from the browser
        window.addEventListener("focus", loadIdentity, { once: true });
      })
      .catch(() => showToast(t("profile.edit.errors.discord_failed"), "error"));
  }, [loadIdentity, t]);

  return (
    <>
      <button
        type="button"
        aria-label={t("profile.title")}
        onClick={() => setOpen(true)}
        className="flex h-[40px] w-[40px] shrink-0 cursor-pointer overflow-hidden rounded-control border-0 bg-bg-elevated p-0 select-none active:scale-[0.96] transition-transform duration-100"
      >
        {/* no avatar: the name's initial, or a person icon */}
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
          const { displayName, username, avatarUrl, bannerUrl } = saved;
          useAuthStore.getState().patchUser({
            ...(displayName !== undefined ? { displayName } : {}),
            ...(username !== undefined ? { username } : {}),
            ...(avatarUrl !== undefined ? { avatarUrl } : {}),
            ...(bannerUrl !== undefined ? { bannerUrl } : {}),
          });
          setLocal((prev) => ({ ...prev, ...saved }));
          loadIdentity();
        }}
        bannerLocked={locked("profile_banner")}
        themeLocked={locked("profile_theme")}
        discord={identity?.discord ?? null}
        onConnectDiscord={connectDiscord}
        onModuleLayoutChange={mine.saveLayout}
        onRetryModule={mine.retryModule}
        cardMenu={controls.cardMenu}
        onConfigureModule={controls.onConfigure}
        modulesStatus={mine.status}
        onRetryProfile={mine.retryLoad}
        activity={mine.activity}
        onActivityChange={(next) => void mine.saveActivity(next)}
      />
      {controls.dialogs}
    </>
  );
}

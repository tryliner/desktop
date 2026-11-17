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
import { showToast } from "@/shared/ui";
import type { ProfileCard, ProfileModule } from "../model/types";
import type { ProfileDraft } from "../model/profileDraft";
import { cardFromIdentity, saveMyProfile } from "../api/saveMyProfile";
import { useMyProfile } from "../api/useMyProfile";
import { useModuleControls } from "./pickers/useModuleControls";
import HandPointIcon from "~icons/streamline-pixel/hand-point";
import ProfileModal from "./ProfileModal";
import { showcaseTestModules } from "./fixtures/showcaseModules";
import bannerFixture from "./fixtures/banner.webp";
import avatarFixture from "./fixtures/avatar.webp";
import friendFixture1 from "./fixtures/friend-1.webp";
import friendFixture2 from "./fixtures/friend-2.webp";
import friendFixture3 from "./fixtures/friend-3.webp";
import trackCoverFixture from "./fixtures/track-cover.webp";
import trackGlowFixture from "./fixtures/track-glow.webp";
import artistFixture1 from "./fixtures/artist-1.webp";
import artistFixture2 from "./fixtures/artist-2.webp";
import artistFixture3 from "./fixtures/artist-3.webp";
import artistFixture4 from "./fixtures/artist-4.webp";
import artistFixture5 from "./fixtures/artist-5.webp";
import playlistFixture1 from "./fixtures/playlist-1.webp";
import playlistFixture2 from "./fixtures/playlist-2.webp";

const TEST_FRIENDS = [
  { displayName: "Alex", username: "alex", avatarUrl: friendFixture1 },
  { displayName: "Mira", username: "mira", avatarUrl: friendFixture2 },
  { displayName: "Theo", username: "theo", avatarUrl: friendFixture3 },
];

const TEST_TRACK = {
  title: "Schroom Clouds",
  artist: "A$AP Rocky",
  coverUrl: trackCoverFixture,
};

function testModules(): ProfileModule[] {
  const now = Date.now();
  return [
    {
      kind: "top-tracks",
      tracks: Array.from({ length: 5 }, () => TEST_TRACK),
      listenedMs: (24 * 60 + 12) * 60000,
    },
    {
      kind: "top-artists",
      artists: [
        { name: "Drake", imageUrl: artistFixture1 },
        { name: "Olivia Rodrigo", imageUrl: artistFixture2 },
        { name: "Glaive", imageUrl: artistFixture3 },
        { name: "Yeat", imageUrl: artistFixture4 },
        { name: "Joji", imageUrl: artistFixture5 },
      ],
    },
    {
      kind: "pinned-playlists",
      playlists: [
        {
          title: "Ночная смена",
          coverUrl: playlistFixture1,
          trackCount: 48,
          durationMs: (2 * 60 + 51) * 60000,
        },
        {
          title: "Летнее",
          coverUrl: playlistFixture2,
          trackCount: 12,
          durationMs: 51 * 60000,
        },
      ],
    },
    {
      kind: "recent",
      tracks: [5, 6, 8, 10, 12].map((minutes) => ({
        title: "Objects In The Mirror",
        artist: "Mac Miller",
        coverUrl: trackGlowFixture,
        playedAt: now - minutes * 60000,
      })),
    },
    {
      kind: "on-repeat",
      track: {
        title: "Кусай локти",
        artist: "MAYOT",
        coverUrl: playlistFixture1,
      },
      playCount: 23,
      dailyPlays: [3, 1, 2, 1, 3, 2, 4],
    },
    {
      kind: "taste-match",
      percent: 78,
      sharedArtists: ["Joji", "Glaive", "Magdalena Bay"],
      avatarUrls: [avatarFixture, artistFixture2],
    },
  ];
}

/**
 * signed in: the real identity card (`/v1/me`, `/v1/me/profile`) and the real modules once they
 * load (`/v1/profiles/:ref`), without friends or a badge (the api has neither yet); signed out:
 * fixtures only.
 */
function testProfile(
  user: PublicUser | null,
  identity: ProfileIdentityFields | null,
  apiModules: ProfileModule[] | null,
  badges: ProfileBadge[],
): ProfileCard {
  const modulesFor = (name: string) => [
    ...testModules(),
    ...showcaseTestModules(name),
  ];
  const badge =
    badges.length > 0 ? <LinerBadges badges={badges} size={24} /> : undefined;
  if (user) {
    const username = user.username ?? "";
    // the owner looking at their own profile is online
    return {
      online: true,
      ...(badge ? { badge } : {}),
      // a few old accounts have neither a name nor a username: the email's name stands in
      displayName: user.displayName || username || emailName(user.email),
      username,
      avatarUrl: user.avatarUrl ?? null,
      bannerUrl: user.bannerUrl ?? null,
      bio: user.bio ?? null,
      ...(identity ? cardFromIdentity(identity) : {}),
      modules: apiModules ?? [],
    };
  }
  return {
    online: true,
    badge: badge ?? <HandPointIcon width={24} height={24} />,
    friends: { count: 5, online: 2, preview: TEST_FRIENDS },
    displayName: "bystrak",
    username: "bystraksk",
    avatarUrl: avatarFixture,
    bannerUrl: bannerFixture,
    bio: "Здравствуйте я крутой бла бла бла не пишите мне пж",
    nameFont: "medeo-pixel",
    links: { telegram: "@bystraksk", discord: "@bystraksk_" },
    modules: modulesFor("bystraksk"),
  };
}

/** the part of an email before the `@`, for an account with no name at all */
function emailName(email: string | undefined): string {
  return email?.split("@")[0]?.trim() ?? "";
}

/** signed out there is nothing to send: the changes only show on this card */
function localChanges(changes: Partial<ProfileDraft>): Partial<ProfileCard> {
  const { displayName, username, bio, avatarUrl, bannerUrl, nameFont, links } =
    changes;
  return {
    ...(displayName !== undefined ? { displayName } : {}),
    ...(username !== undefined ? { username } : {}),
    ...(bio !== undefined ? { bio: bio || null } : {}),
    ...(avatarUrl !== undefined ? { avatarUrl } : {}),
    ...(bannerUrl !== undefined ? { bannerUrl } : {}),
    ...(nameFont !== undefined ? { nameFont } : {}),
    ...(links !== undefined
      ? {
          links: {
            ...(links.telegram ? { telegram: links.telegram } : {}),
            ...(links.discord ? { discord: links.discord } : {}),
          },
        }
      : {}),
  };
}

export default function ProfileModalTestButton() {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const badges = useMyBadges();
  const [open, setOpen] = useState(false);
  const [fixtureLayout, setFixtureLayout] = useState<string[][]>();
  const [local, setLocal] = useState<Partial<ProfileCard>>({});
  // what the plan opens now (the api may open Plus profile features to everyone); null: unknown
  const [features, setFeatures] = useState<PlanFeature[] | null>(null);
  const signedIn = Boolean(user);
  const locked = (feature: PlanFeature) =>
    features !== null && !features.includes(feature);

  const mine = useMyProfile(user?.id ?? null, open && signedIn);
  const controls = useModuleControls(signedIn ? mine : null);
  const { identity, reload } = mine;
  const loadIdentity = useCallback(() => void reload(), [reload]);

  // whether the banner and the theme are open (Plus)
  useEffect(() => {
    if (!open || !signedIn) return;
    api
      .getMyPlan()
      .then((answer) => setFeatures(answer.features))
      .catch(() => {});
  }, [open, signedIn]);

  const profile = useMemo(
    () => ({
      ...testProfile(user, identity, mine.modules, badges),
      ...local,
      moduleLayout: signedIn ? mine.layout : fixtureLayout,
    }),
    [
      user,
      identity,
      mine.modules,
      badges,
      mine.layout,
      local,
      signedIn,
      fixtureLayout,
    ],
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
        className="flex h-[40px] w-[40px] shrink-0 cursor-pointer overflow-hidden rounded-control border-0 bg-bg-elevated p-0 select-none"
      >
        <img
          src={profile.avatarUrl ?? undefined}
          alt=""
          className="h-full w-full object-cover"
          draggable={false}
        />
      </button>
      <ProfileModal
        open={open}
        onClose={() => setOpen(false)}
        profile={profile}
        isOwner
        onSaveProfile={async (changes, _draft, files) => {
          if (!signedIn) {
            setLocal((prev) => ({ ...prev, ...localChanges(changes) }));
            return;
          }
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
        bannerLocked={signedIn && locked("profile_banner")}
        themeLocked={signedIn && locked("profile_theme")}
        discord={signedIn ? (identity?.discord ?? null) : undefined}
        onConnectDiscord={signedIn ? connectDiscord : undefined}
        onModuleLayoutChange={signedIn ? mine.saveLayout : setFixtureLayout}
        onRetryModule={signedIn ? mine.retryModule : undefined}

        cardMenu={signedIn ? controls.cardMenu : undefined}
        onConfigureModule={signedIn ? controls.onConfigure : undefined}
        modulesStatus={signedIn ? mine.status : undefined}
        onRetryProfile={signedIn ? mine.retryLoad : undefined}
        activity={signedIn ? mine.activity : undefined}
        onActivityChange={
          signedIn ? (next) => void mine.saveActivity(next) : undefined
        }
      />
      {controls.dialogs}
    </>
  );
}

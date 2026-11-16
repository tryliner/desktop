import { useMemo, useState } from "react";
import { useAuthStore } from "@/features/auth";
import { useMyBadges } from "@/features/discord";
import { LinerBadges } from "@/entities/badge";
import type { ProfileBadge } from "@/shared/contracts";
import type { PublicUser } from "@/entities/user";
import { useTranslation } from "@/languages";
import { useListeningModules } from "../hooks/useListeningModules";
import type { ProfileCard, ProfileModule } from "../model/types";
import HandPointIcon from "~icons/streamline-pixel/hand-point";
import ProfileModal from "./ProfileModal";
import { showcaseTestModules } from "./fixtures/showcaseModules";
import bannerFixture from "./fixtures/banner.webp";
import avatarFixture from "./fixtures/avatar.webp";
import friendFixture1 from "./fixtures/friend-1.webp";
import friendFixture2 from "./fixtures/friend-2.webp";
import friendFixture3 from "./fixtures/friend-3.webp";

const TEST_FRIENDS = [
  { displayName: "Alex", username: "alex", avatarUrl: friendFixture1 },
  { displayName: "Mira", username: "mira", avatarUrl: friendFixture2 },
  { displayName: "Theo", username: "theo", avatarUrl: friendFixture3 },
];

function testProfile(
  user: PublicUser | null,
  badges: ProfileBadge[],
  listening: ProfileModule[],
): ProfileCard {
  const username = user?.username || "bystraksk";
  return {
    displayName: user?.displayName ?? "bystrak",
    username,
    avatarUrl: user?.avatarUrl || avatarFixture,
    bannerUrl: bannerFixture,
    online: true,
    bio: "Здравствуйте я крутой бла бла бла не пишите мне пж",
    badge:
      badges.length > 0 ? (
        <LinerBadges badges={badges} size={24} />
      ) : (
        <HandPointIcon width={24} height={24} />
      ),
    nameFont: "medeo-pixel",
    friends: { count: 5, online: 2, preview: TEST_FRIENDS },
    links: { telegram: `@${username}`, discord: `@${username}_` },
    modules: [...listening, ...showcaseTestModules(username)],
  };
}

export default function ProfileModalTestButton() {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const badges = useMyBadges();
  const [open, setOpen] = useState(false);
  const [moduleLayout, setModuleLayout] = useState<string[][]>();
  const listening = useListeningModules(user?.id ?? null, open);
  const profile = useMemo(
    () => ({ ...testProfile(user, badges, listening), moduleLayout }),
    [user, badges, listening, moduleLayout],
  );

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
        onModuleLayoutChange={setModuleLayout}
      />
    </>
  );
}

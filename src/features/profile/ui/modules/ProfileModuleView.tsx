import { useTranslation } from "@/languages";
import type { ProfileModule, ReadyModule } from "../../model/modules";
import { profilePlaylist, profileTrack, recentTrack } from "../../lib/adapters";
import type { ModuleSize } from "../../model/types";
import { EmptyModule } from "./BasicModules";
import { FriendsWallModule } from "./FriendsWallModule";
import { LyricQuoteModule } from "./LyricQuoteModule";
import { MonthlyRecapModule } from "./MonthlyRecapModule";
import { ShelfModule } from "./ShelfModule";
import { TopGenresModule } from "./TopGenresModule";
import { OnRepeatModule } from "./OnRepeatModule";
import { PinnedPlaylistsModule } from "./PinnedPlaylistsModule";
import { RecentModule } from "./RecentModule";
import { TasteMatchModule } from "./TasteMatchModule";
import { TopArtistsModule } from "./TopArtistsModule";
import { TopTracksModule } from "./TopTracksModule";

interface ProfileModuleViewProps {
  module: ProfileModule;
  size: ModuleSize;
  avatarUrls?: (string | null)[];
  partnerName?: string | null;
}

function ReadyModule({
  module,
  size,
  avatarUrls,
  partnerName,
}: ProfileModuleViewProps & {
  module: ReadyModule;
}) {
  switch (module.type) {
    case "top_tracks":
      return (
        <TopTracksModule
          tracks={module.data.items.map((item) => profileTrack(item.track))}
          listenedMs={module.data.listenedMs}
          size={size}
        />
      );
    case "top_artists":
      return (
        <TopArtistsModule
          artists={module.data.items.map((item) => ({
            name: item.artist.name,
            imageUrl: item.cover?.url ?? "",
          }))}
          size={size}
        />
      );
    case "on_repeat":
      return (
        <OnRepeatModule
          track={profileTrack(module.data.track)}
          playCount={module.data.plays}
          days={module.data.days}
          size={size}
        />
      );
    case "recent_tracks":
      return (
        <RecentModule
          tracks={module.data.items.map((item) =>
            recentTrack(item.track, item.playedAt),
          )}
          size={size}
        />
      );
    case "pinned_playlists":
      return (
        <PinnedPlaylistsModule
          playlists={module.data.items.map(profilePlaylist)}
          size={size}
        />
      );
    case "taste_match":
      return (
        <TasteMatchModule
          percent={module.data.percent}
          sharedArtists={module.data.sharedArtists.map((artist) => artist.name)}
          avatarUrls={avatarUrls ?? []}
          partnerName={partnerName}
          size={size}
        />
      );
    case "top_genres":
      return <TopGenresModule genres={module.data.items} size={size} />;
    case "monthly_recap":
      return <MonthlyRecapModule recap={module.data} size={size} />;
    case "lyric_quote":
      return (
        <LyricQuoteModule
          track={profileTrack(module.data.track)}
          line={module.data.line}
          size={size}
        />
      );
    case "shelf":
      return (
        <ShelfModule
          albums={module.data.items}
          total={module.data.total}
          size={size}
        />
      );
    case "friends_wall":
      return (
        <FriendsWallModule
          ownerName={module.data.ownerName}
          total={module.data.total}
          stickers={module.data.stickers}
          size={size}
        />
      );
  }
}

export function ProfileModuleView({
  module,
  size,
  avatarUrls,
  partnerName,
}: ProfileModuleViewProps) {
  const { t } = useTranslation();
  if (module.state === "ready") {
    return (
      <ReadyModule
        module={module}
        size={size}
        avatarUrls={avatarUrls}
        partnerName={partnerName}
      />
    );
  }
  if (module.type === "taste_match" && module.state === "empty") {
    return (
      <TasteMatchModule
        percent={null}
        sharedArtists={[]}
        avatarUrls={avatarUrls ?? [null, null]}
        partnerName={partnerName}
        size={size}
      />
    );
  }
  return (
    <EmptyModule
      title={t(`profile.modules.${module.type}`)}
      message={t(
        module.state === "unavailable"
          ? "profile.module_unavailable"
          : `profile.module_empty.${module.type}`,
      )}
    />
  );
}

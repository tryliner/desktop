import type { ProfileModule } from "../../model/types";
import { FriendsWallModule } from "./FriendsWallModule";
import { LyricQuoteModule } from "./LyricQuoteModule";
import { MonthlyRecapModule } from "./MonthlyRecapModule";
import { OnRepeatModule } from "./OnRepeatModule";
import { PlaceholderModule } from "./PlaceholderModule";
import { PinnedPlaylistsModule } from "./PinnedPlaylistsModule";
import { RecentModule } from "./RecentModule";
import { ShelfModule } from "./ShelfModule";
import { TasteMatchModule } from "./TasteMatchModule";
import { TopArtistsModule } from "./TopArtistsModule";
import { TopTracksModule } from "./TopTracksModule";

interface ProfileModuleViewProps {
  module: ProfileModule;
  /** reads an api card again; offered on one that could not be read */
  onRetry?: (moduleId: string) => Promise<void> | void;
  /** opens what fills an empty card, when the owner fills it by hand */
  onConfigure?: () => void;
}

export function ProfileModuleView({
  module,
  onRetry,
  onConfigure,
}: ProfileModuleViewProps) {
  switch (module.kind) {
    case "placeholder":
      return (
        <PlaceholderModule
          type={module.type}
          state={module.state}
          onRetry={onRetry && module.id ? () => onRetry(module.id!) : undefined}
          onConfigure={onConfigure}
        />
      );
    case "top-tracks":
      return (
        <TopTracksModule
          tracks={module.tracks}
          listenedMs={module.listenedMs}
        />
      );
    case "top-artists":
      return <TopArtistsModule artists={module.artists} />;
    case "pinned-playlists":
      return <PinnedPlaylistsModule playlists={module.playlists} />;
    case "recent":
      return <RecentModule tracks={module.tracks} />;
    case "on-repeat":
      return (
        <OnRepeatModule
          track={module.track}
          playCount={module.playCount}
          dailyPlays={module.dailyPlays}
        />
      );
    case "taste-match":
      return (
        <TasteMatchModule
          percent={module.percent}
          sharedArtists={module.sharedArtists}
          avatarUrls={module.avatarUrls}
        />
      );
    case "monthly-recap":
      return (
        <MonthlyRecapModule
          month={module.month}
          minutes={module.minutes}
          track={module.track}
          trackPlays={module.trackPlays}
          artist={module.artist}
          artistPlays={module.artistPlays}
        />
      );
    case "lyric-quote":
      return <LyricQuoteModule track={module.track} line={module.line} />;
    case "shelf":
      return <ShelfModule albums={module.albums} total={module.total} />;
    case "friends-wall":
      return (
        <FriendsWallModule
          ownerName={module.ownerName}
          total={module.total}
          stickers={module.stickers}
        />
      );
  }
}

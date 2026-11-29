import type { ProfileModule } from "../../model/types";
import { NowPlayingModule } from "./NowPlayingModule";
import { PlaceholderModule } from "./PlaceholderModule";
import { PinnedPlaylistsModule } from "./PinnedPlaylistsModule";
import { RecentModule } from "./RecentModule";
import { SavedAlbumsModule } from "./SavedAlbumsModule";
import { TopArtistsModule } from "./TopArtistsModule";
import { TopTracksModule } from "./TopTracksModule";

interface ProfileModuleViewProps {
  module: ProfileModule;
  /** reads an api card again; offered on one that could not be read */
  onRetry?: (moduleId: string) => Promise<void> | void;
  /** opens what fills an empty card, when the owner fills it by hand */
  onConfigure?: () => void;
  /** a live card with nothing to show leaves the profile (the owner's hidden section keeps it) */
  hideWhenIdle?: boolean;
}

export function ProfileModuleView({
  module,
  onRetry,
  onConfigure,
  hideWhenIdle,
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
          range={module.range}
        />
      );
    case "top-artists":
      return <TopArtistsModule artists={module.artists} range={module.range} />;
    case "pinned-playlists":
      return <PinnedPlaylistsModule playlists={module.playlists} />;
    case "recent":
      return <RecentModule tracks={module.tracks} />;
    case "saved-albums":
      return <SavedAlbumsModule albums={module.albums} />;
    case "now-playing":
      return <NowPlayingModule hideWhenIdle={hideWhenIdle} />;
  }
}

import type { ProfileModule } from "../../model/types";
import { PlaceholderModule } from "./PlaceholderModule";
import { PinnedPlaylistsModule } from "./PinnedPlaylistsModule";
import { RecentModule } from "./RecentModule";
import { ShelfModule } from "./ShelfModule";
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
    case "shelf":
      return <ShelfModule albums={module.albums} total={module.total} />;
  }
}

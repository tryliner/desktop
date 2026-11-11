import { useState } from "react";
import { cn } from "@/shared/lib";
import { reconcileLayout, type ModuleLayout } from "../../lib/moduleLayout";
import type { ProfileModule } from "../../model/types";
import { OnRepeatModule } from "./OnRepeatModule";
import { PinnedPlaylistsModule } from "./PinnedPlaylistsModule";
import { RecentModule } from "./RecentModule";
import { TasteMatchModule } from "./TasteMatchModule";
import { TopArtistsModule } from "./TopArtistsModule";
import { TopTracksModule } from "./TopTracksModule";
import { useModuleDrag } from "./useModuleDrag";

function ProfileModuleView({ module }: { module: ProfileModule }) {
  switch (module.kind) {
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
  }
}

function keyModules(modules: ProfileModule[]) {
  const seen = new Map<string, number>();
  return modules.map((module) => {
    const count = (seen.get(module.kind) ?? 0) + 1;
    seen.set(module.kind, count);
    return { key: count > 1 ? `${module.kind}-${count}` : module.kind, module };
  });
}

interface ProfileModulesProps {
  modules: ProfileModule[];
  layout?: ModuleLayout;
  editable?: boolean;
  onLayoutChange?: (layout: ModuleLayout) => void;
}

export function ProfileModules({
  modules,
  layout: savedLayout,
  editable,
  onLayoutChange,
}: ProfileModulesProps) {
  const keyed = keyModules(modules);
  const byKey = new Map(keyed.map(({ key, module }) => [key, module]));
  const [arranged, setArranged] = useState(savedLayout);
  const layout = reconcileLayout(
    arranged,
    keyed.map(({ key }) => key),
  );
  const { containerRef, cardRef, onPointerDown, draggingKey } = useModuleDrag(
    layout,
    setArranged,
    onLayoutChange,
  );

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative grid grid-cols-2 items-start gap-3",
        draggingKey && "cursor-grabbing select-none",
      )}
    >
      {layout.map((column, columnIndex) => (
        <div key={columnIndex} className="flex min-w-0 flex-col gap-3">
          {column.map((key) => (
            <div
              key={key}
              ref={cardRef(key)}
              onPointerDown={editable ? onPointerDown(key) : undefined}
              className={cn(
                "flex flex-col rounded-item",
                editable && "touch-none",
                draggingKey === key &&
                  "relative z-20 bg-surface-glass bg-[linear-gradient(var(--surface-glass),var(--surface-glass))] shadow-[0_16px_40px_rgb(0_0_0/0.35)]",
              )}
            >
              <ProfileModuleView module={byKey.get(key)!} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

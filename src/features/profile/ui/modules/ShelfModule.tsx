import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ProfileAlbum } from "../../model/types";
import { ModuleCard, ModuleGlow } from "./ModuleCard";

const FULL_COVERS = 2;
const SHELF_LIMIT = 8;

function AlbumSlot({ album, spine }: { album: ProfileAlbum; spine: boolean }) {
  return (
    <li
      title={`${album.title} · ${album.artist}`}
      className={cn(
        "relative h-full overflow-hidden rounded-control bg-fill",
        spine
          ? "min-w-3 flex-1 transition-[flex-grow] duration-300 ease-out hover:flex-[5]"
          : "aspect-square shrink-0",
      )}
    >
      <img
        src={album.coverUrl}
        alt=""
        draggable={false}
        className="absolute top-0 left-1/2 aspect-square h-full max-w-none -translate-x-1/2 object-cover select-none"
      />
    </li>
  );
}

interface ShelfModuleProps {
  albums: ProfileAlbum[];
  total: number;
}

export function ShelfModule({ albums, total }: ShelfModuleProps) {
  const { t } = useTranslation();
  const shown = albums.slice(0, SHELF_LIMIT);
  const spines = shown.slice(FULL_COVERS);
  const featured = spines[0] ?? shown[0];
  const caption =
    featured && spines.length > 1
      ? t("profile.shelf_more", {
          title: featured.title,
          count: spines.length - 1,
        })
      : featured?.title;

  return (
    <ModuleCard
      title={t("profile.shelf_title")}
      action={
        <span className="shrink-0 text-title text-text-secondary tabular-nums">
          {t("profile.shelf_count", { shown: shown.length, total })}
        </span>
      }
      glow={
        shown[0] ? (
          <ModuleGlow src={shown[0].coverUrl} className="opacity-35" />
        ) : null
      }
    >
      <ul className="m-0 flex h-24 list-none gap-1.5 p-0">
        {shown.map((album, index) => (
          <AlbumSlot
            key={`${album.title}-${index}`}
            album={album}
            spine={index >= FULL_COVERS}
          />
        ))}
      </ul>
      {caption ? (
        <p className="m-0 truncate text-body text-text-secondary">{caption}</p>
      ) : null}
    </ModuleCard>
  );
}

import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ProfileAlbum } from "../../model/types";
import { FadeImage } from "./FadeImage";
import { ModuleCard } from "./ModuleCard";
import { useOpenAlbumProps } from "./ProfileLinks";

const SAVED_ALBUMS_LIMIT = 4;

function AlbumSlot({ album }: { album: ProfileAlbum }) {
  const open = useOpenAlbumProps(album);
  const label = [album.title, album.artist]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(" — ");

  return (
    <li
      {...open}
      title={label}
      className={cn(
        "relative aspect-square w-full overflow-hidden rounded-control bg-fill select-none",
        open
          ? "cursor-pointer transition-[filter] duration-150 hover:brightness-110"
          : "cursor-default",
      )}
    >
      {album.coverUrl ? (
        <FadeImage src={album.coverUrl} className="size-full bg-fill" />
      ) : null}
    </li>
  );
}

interface SavedAlbumsModuleProps {
  albums: ProfileAlbum[];
}

export function SavedAlbumsModule({ albums }: SavedAlbumsModuleProps) {
  const { t } = useTranslation();
  const shown = albums.slice(0, SAVED_ALBUMS_LIMIT);

  return (
    <ModuleCard title={t("profile.saved_albums_title")}>
      <ul className="m-0 grid grid-cols-4 list-none gap-2 p-0">
        {shown.map((album, index) => (
          <AlbumSlot
            key={album.id ?? `${album.title}-${index}`}
            album={album}
          />
        ))}
      </ul>
    </ModuleCard>
  );
}

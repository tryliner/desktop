import { Link } from "react-router-dom";
import { useCallback, useState } from "react";
import ExplicitBadge from "@/shared/ui/ExplicitBadge";
import CoverImage from "@/features/covers/ui/CoverImage";
import { useSongMenuItems } from "@/features/player/hooks/useSongMenuItems";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { prefetchCollection } from "../hooks/useCollection";
import { openRelease } from "../lib/openRelease";

export interface ReleaseCardProps {
  id: string;
  title: string;
  artist?: string;
  coverUrl: string;
  releaseType: "single" | "ep";
  year?: string;
  explicit?: boolean;
  className?: string;
}

export default function ReleaseCard({
  id,
  title,
  artist,
  coverUrl,
  releaseType,
  year,
  explicit = false,
  className = "",
}: ReleaseCardProps) {
  const label = releaseType === "ep" ? "EP" : "Single";
  const navigate = useStableNavigate();
  const path = `/collection?type=release&id=${encodeURIComponent(id)}`;

  const menuItems = useSongMenuItems({
    id,
    title,
    artists: artist ?? "",
    coverUrl,
    searchType: "album",
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (menuItems.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      setMenuPosition({ x: e.clientX, y: e.clientY });
      setMenuOpen(true);
    },
    [menuItems],
  );

  const handleMenuOpenChange = useCallback((isOpen: boolean) => {
    setMenuOpen(isOpen);
    if (!isOpen) setMenuPosition(null);
  }, []);

  return (
    <div onContextMenu={handleContextMenu} className="relative">
      <Link
        to={path}
        onPointerDown={() => prefetchCollection("album", id)}
        onClick={(event) => {
          if (releaseType !== "single") return;
          event.preventDefault();
          event.currentTarget.blur();
          void openRelease(id, () => navigate(path), { releaseType });
        }}
        className={`group flex flex-col gap-[8px] no-underline cursor-pointer ${className}`}
      >
        <div className="relative aspect-square w-full overflow-hidden rounded-control bg-border-alpha-14">
          {coverUrl ? (
            <CoverImage
              src={coverUrl}
              alt={title}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 16vw"
              className="object-cover transition-all duration-300 group-hover:brightness-[1.15]"
            />
          ) : null}
        </div>
        <div className="flex flex-col">
          <span className="truncate text-label font-[500] text-text-primary">
            {title}
          </span>
          <span className="flex items-center gap-[5px] truncate text-body text-text-tertiary">
            {explicit && <ExplicitBadge />}
            <span>{label}</span>
            {year && (
              <>
                <span
                  className="w-[3px] h-[3px] rounded-full bg-text-tertiary/40 shrink-0"
                  aria-hidden
                />
                <span>{year}</span>
              </>
            )}
          </span>
        </div>
      </Link>
      {menuItems.length > 0 && (
        <DropdownMenu
          trigger={<span />}
          items={menuItems}
          open={menuOpen}
          onOpenChange={handleMenuOpenChange}
          position={menuPosition}
        />
      )}
    </div>
  );
}

import { useCallback, useState, type MouseEvent, type ReactNode } from "react";
import { PlayFill } from "@mingcute/react";
import { Link } from "react-router-dom";
import { CoverImage } from "@/features/covers";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { DropdownMenu, type DropdownMenuItem } from "@/shared/ui";

export interface ReleaseCardFrameProps {
  title: string;
  coverUrl: string;
  to: string;
  linkState: unknown;
  className?: string;
  busy: boolean;
  playing: boolean;
  menuItems: DropdownMenuItem[];
  meta: ReactNode;
  onPrefetch: () => void;
  onOpen: (event: MouseEvent<HTMLAnchorElement>) => void;
  onPlay: () => Promise<void>;
}

export default function ReleaseCardFrame({
  title,
  coverUrl,
  to,
  linkState,
  className = "",
  busy,
  playing,
  menuItems,
  meta,
  onPrefetch,
  onOpen,
  onPlay,
}: ReleaseCardFrameProps) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const handleContextMenu = useCallback(
    (event: MouseEvent) => {
      if (menuItems.length === 0) return;
      event.preventDefault();
      event.stopPropagation();
      setMenuPosition({ x: event.clientX, y: event.clientY });
      setMenuOpen(true);
    },
    [menuItems],
  );

  const handleMenuOpenChange = useCallback((isOpen: boolean) => {
    setMenuOpen(isOpen);
    if (!isOpen) setMenuPosition(null);
  }, []);

  return (
    <div
      onContextMenu={handleContextMenu}
      className={cn("group relative flex flex-col gap-[8px]", className)}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-control bg-border-alpha-14">
        <Link
          to={to}
          state={linkState}
          onPointerDown={onPrefetch}
          onClick={onOpen}
          tabIndex={-1}
          aria-hidden="true"
          className="block h-full w-full no-underline cursor-pointer"
        >
          {coverUrl && (
            <CoverImage
              src={coverUrl}
              alt={title}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 16vw"
              className="object-cover transition-all duration-300 group-hover:brightness-[1.08]"
            />
          )}
        </Link>
        <button
          type="button"
          disabled={busy}
          onPointerDown={onPrefetch}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void onPlay();
          }}
          aria-label={`${t("artist.play")} ${title}`}
          title={t("artist.play")}
          className={cn(
            "absolute bottom-[8px] right-[8px] flex h-[36px] w-[36px] cursor-pointer items-center justify-center rounded-full border-0 bg-text-primary text-bg-canvas opacity-0 shadow-[0_6px_18px_rgba(0,0,0,0.35)] transition-all duration-150 group-hover:opacity-100 focus-visible:opacity-100 hover:scale-[1.05] active:scale-[0.95] disabled:opacity-60",
            playing && "opacity-100",
          )}
        >
          {playing ? (
            <span className="h-[14px] w-[14px] animate-spin rounded-full border-[2px] border-current border-t-transparent" />
          ) : (
            <PlayFill size={16} className="translate-x-[1px]" />
          )}
        </button>
      </div>
      <Link
        to={to}
        state={linkState}
        onPointerDown={onPrefetch}
        onClick={onOpen}
        className="flex flex-col no-underline cursor-pointer"
      >
        <span className="truncate text-label font-[500] text-text-primary">
          {title}
        </span>
        <span className="flex items-center gap-[5px] truncate text-body text-text-tertiary">
          {meta}
        </span>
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

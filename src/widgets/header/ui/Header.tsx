import { forwardRef, memo } from "react";
import { MusicNote } from "@solar-icons/react";
import WindowControls from "@/features/navigation/ui/WindowControls";
import { useWindowState } from "@/features/navigation";
import { cn } from "@/shared/lib";
import { HistoryNavIsland } from "./HistoryNavIsland";

export interface HeaderProps {
  searchOpen?: boolean;
  onSearchToggle?: () => void;
  className?: string;
}

export const Header = forwardRef<HTMLElement, HeaderProps>(function Header(
  { className },
  ref,
) {
  const { usesNativeControls } = useWindowState();
  return (
    <header
      ref={ref}
      data-window-drag
      className={cn(
        "relative z-45 w-full shrink-0 select-none bg-transparent h-[28px] flex items-center justify-between",
        className,
      )}
    >
      <HistoryNavIsland className="ml-[8px] gap-[8px]" />

      <div className="flex items-center gap-[8px] mr-[6px] shrink-0">
        <button
          type="button"
          aria-label="Open lyrics pop-up"
          title="Open lyrics pop-up"
          data-no-window-drag
          onClick={() => void window.linerElectron?.lyricsPopupToggle?.()}
          className="inline-flex h-[24px] w-[24px] cursor-pointer items-center justify-center rounded-[6px] border-0 bg-transparent text-text-secondary transition-colors hover:bg-fill hover:text-text-primary pointer-events-auto"
        >
          <MusicNote size={15} weight="Outline" />
        </button>
        {!usesNativeControls && (
          <div
            data-no-window-drag
            data-window-controls
            data-no-tooltip="true"
            className="flex items-center gap-[10px] shrink-0 select-none pointer-events-auto"
          >
            {/* on the canvas: theme colors, like the history arrows (white vanished on light) */}
            <WindowControls bare />
          </div>
        )}
      </div>
    </header>
  );
});

export default memo(Header);

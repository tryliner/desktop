import { memo } from "react";
import { Link } from "react-router-dom";
import { OnlineFriendsStrip } from "@/features/friends";
import { ProfileModalTestButton } from "@/features/profile";
import { SidebarStatusBadge } from "@/features/connectivity";
import { SidebarLibrary } from "./SidebarLibrary";
import { SidebarNavItems } from "./SidebarNavItems";
import { SidebarSettingsButton } from "./SidebarSettingsButton";

export interface SidebarProps {
  searchOpen: boolean;
  onSearchToggle: () => void;
}

function Sidebar({ searchOpen, onSearchToggle }: SidebarProps) {
  return (
    <div className="h-full w-[56px] flex flex-col items-center gap-[6px]">
      {/* one panel for nav and library; hugs its content and scrolls the
          library once it reaches the avatar */}
      <div className="w-full min-h-0 flex flex-col">
        <nav className="shrink-0 flex flex-col items-center gap-[8px] pt-[11px] pb-[14px]">
          <Link
            to="/"
            aria-label="Liner"
            draggable={false}
            className="mb-[9px] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            <svg
              width="34"
              height="26"
              viewBox="0 0 45 35"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-label="Liner"
              className="h-[26px] w-auto select-none fill-accent-brand-text"
            >
              <path d="M4 0C1.79086 0 0 1.79086 0 4V27.2081C0 30.2751 3.30951 32.201 5.97608 30.6859L13.9629 26.1478C16.6295 24.6327 19.939 26.5587 19.939 29.6256V31C19.939 33.2091 21.7298 35 23.939 35H41C43.2091 35 45 33.2091 45 31V27.5586C45 25.3494 43.2091 23.5586 41 23.5586H35.2783C33.0691 23.5586 31.2783 21.7677 31.2783 19.5586V10.0519C31.2783 6.98497 27.9688 5.05899 25.3022 6.57411L17.3153 11.1121C14.6488 12.6273 11.3393 10.7013 11.3393 7.63433V4C11.3393 1.79086 9.54843 0 7.33929 0H4Z" />
            </svg>
          </Link>
          <SidebarNavItems
            searchOpen={searchOpen}
            onSearchToggle={onSearchToggle}
          />
          <SidebarSettingsButton />
        </nav>

        <SidebarLibrary />
      </div>

      {/* 40px avatar in the 52px column: 6px from the sides and the bottom,
          so 12px from the window's left and bottom edges alike */}
      <div className="mt-auto shrink-0 flex flex-col items-center pb-[6px]">
        <OnlineFriendsStrip />
        <SidebarStatusBadge />
        <ProfileModalTestButton />
      </div>
    </div>
  );
}

export default memo(Sidebar);

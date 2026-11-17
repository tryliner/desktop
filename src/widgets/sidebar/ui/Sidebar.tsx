import { Suspense, memo } from "react";
import { Link } from "react-router-dom";
import { ProfileModalTestButton } from "@/features/profile";
import logo from "@/assets/logo.svg";
import { SidebarLibrary } from "./SidebarLibrary";
import { SidebarNavItems } from "./SidebarNavItems";
import { SidebarSettingsButton } from "./SidebarSettingsButton";

export interface SidebarProps {
  searchOpen: boolean;
  onSearchToggle: () => void;
}

function Sidebar({ searchOpen, onSearchToggle }: SidebarProps) {
  return (
    <div className="h-full w-[52px] flex flex-col items-center gap-[6px]">
      {/* one panel for nav and library; hugs its content and scrolls the
          library once it reaches the avatar */}
      <div className="w-full min-h-0 flex flex-col rounded-item bg-bg-glass backdrop-blur-[20px] [transform:translateZ(0)]">
        <nav className="shrink-0 flex flex-col items-center gap-[20px] py-[16px]">
          <Link
            to="/"
            title="Liner"
            className="flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            <img
              src={logo}
              alt="Liner"
              width={30}
              height={23}
              className="h-[23px] w-auto object-contain theme-logo invert dark:invert-0 select-none"
              draggable={false}
            />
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
      {ProfileModalTestButton ? (
        <div className="mt-auto shrink-0 flex justify-center pb-[6px]">
          <Suspense fallback={null}>
            <ProfileModalTestButton />
          </Suspense>
        </div>
      ) : null}
    </div>
  );
}

export default memo(Sidebar);

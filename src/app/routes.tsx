import { Activity, useContext, useRef, type ReactElement } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { HomePage } from "@/pages/home";
import { LibraryPage } from "@/pages/library";
import { PlaylistPage } from "@/pages/playlist";
import { CachedTracksPage } from "@/pages/cached-tracks";
import { LocalTracksPage } from "@/pages/local-tracks";
import { SavedLikesPage } from "@/pages/saved-likes";
import { ArtistPage } from "@/pages/artist";
import { CollectionPage } from "@/pages/collection";
import { LoginPage } from "@/pages/login";
import PlayerPage from "@/features/player/ui/FullscreenPlayer";
import { FullscreenRouteContext } from "@/features/navigation/fullscreenRouteContext";
import KeepAlivePage from "./KeepAlivePage";

const KEPT_PAGES: ReadonlyArray<{ path: string; element: ReactElement }> = [
  {
    path: "/",
    element: (
      <KeepAlivePage>
        <HomePage />
      </KeepAlivePage>
    ),
  },
  {
    path: "/library",
    element: (
      <KeepAlivePage>
        <LibraryPage />
      </KeepAlivePage>
    ),
  },
];

const PLAYER_PATH = "/player";

export function AppRoutes() {
  const location = useLocation();
  const inFullscreenOverlay = useContext(FullscreenRouteContext);
  const shellLocationRef = useRef(location);
  if (location.pathname !== PLAYER_PATH) shellLocationRef.current = location;

  if (inFullscreenOverlay) return <PlayerPage />;
  if (location.pathname === "/login") return <LoginPage />;

  const shellLocation = shellLocationRef.current;
  const { pathname, search } = shellLocation;
  const isKept = KEPT_PAGES.some((page) => page.path === pathname);

  return (
    <>
      {KEPT_PAGES.map(({ path, element }) => (
        <Activity key={path} mode={pathname === path ? "visible" : "hidden"}>
          {element}
        </Activity>
      ))}
      {!isKept && (
        <div key={`${pathname}?${search}`} className="page-transition">
          <Routes location={shellLocation}>
            <Route path="/library/playlist" element={<PlaylistPage />} />
            <Route path="/library/local" element={<LocalTracksPage />} />
            <Route path="/library/cached" element={<CachedTracksPage />} />
            <Route path="/library/saved" element={<SavedLikesPage />} />
            <Route path="/artist" element={<ArtistPage />} />
            <Route path="/collection" element={<CollectionPage />} />
            <Route path="/settings" element={<Navigate to="/" replace />} />
            <Route path={PLAYER_PATH} element={null} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      )}
    </>
  );
}

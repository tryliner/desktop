import { Suspense, useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, toClientTrack } from "@/shared/api";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { SharedProfileModal } from "@/widgets/profile";
import { useRoomJoinLink } from "@/features/rooms";
import { useAuthStore } from "@/entities/session";
import {
  onOpenProfileRequest,
  requestOpenOwnProfile,
} from "@/shared/utils/openProfile";
import { useTranslation } from "@/languages";
import { showToast } from "@/shared/ui";
import { onOpenSharedRequest } from "@/shared/utils/openShared";

interface DeeplinkTarget {
  type: "artist" | "album" | "playlist" | "track" | "profile" | "room";
  id: string;
}

// opens shared entities arriving via liner:// deeplinks (main pre-validates)
export default function DeeplinkHandler() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  // a shared profile opens as a modal over whatever page is showing, so it is not a route
  const [profileUsername, setProfileUsername] = useState<string | null>(null);
  const [hasOpenedProfile, setHasOpenedProfile] = useState(false);
  if (profileUsername && !hasOpenedProfile) setHasOpenedProfile(true);

  useEffect(() => {
    setProfileUsername(null);
  }, [location.key]);

  const joinRoom = useRoomJoinLink();

  const openProfile = useCallback((username: string) => {
    const mine = useAuthStore.getState().user?.username;
    if (mine && mine.toLowerCase() === username.toLowerCase()) {
      setProfileUsername(null);
      requestOpenOwnProfile();
      return;
    }
    setProfileUsername(username);
  }, []);

  useEffect(() => {
    const open = (target: DeeplinkTarget) => {
      void (async () => {
        try {
          if (target.type !== "profile") setProfileUsername(null);
          switch (target.type) {
            case "artist":
              navigate(`/artist?id=${encodeURIComponent(target.id)}`);
              break;
            case "album":
              navigate(
                `/collection?type=album&id=${encodeURIComponent(target.id)}`,
              );
              break;
            case "playlist":
              navigate(
                `/collection?type=playlist&id=${encodeURIComponent(target.id)}`,
              );
              break;
            case "track": {
              const track = toClientTrack(await api.getTrack(target.id));
              playerEngine.playTrack(
                track,
                [track],
                track.artists,
                track.coverUrl,
              );
              navigate("/player");
              break;
            }
            case "profile":
              openProfile(target.id);
              break;
            case "room":
              joinRoom(target.id);
              break;
          }
        } catch {
          showToast(t("share.gone"), "error");
        }
      })();
    };
    const off = window.linerElectron?.onDeeplink(open);
    const offShared = onOpenSharedRequest(open);
    void window.linerElectron?.takeDeeplink().then((target) => {
      if (target) open(target);
    });
    return () => {
      off?.();
      offShared();
    };
  }, [navigate, openProfile, joinRoom, t]);

  useEffect(() => onOpenProfileRequest(openProfile), [openProfile]);

  if (!hasOpenedProfile) return null;
  return (
    <Suspense fallback={null}>
      <SharedProfileModal
        username={profileUsername}
        onClose={() => setProfileUsername(null)}
      />
    </Suspense>
  );
}

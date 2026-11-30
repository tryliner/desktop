import { Suspense, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, toClientTrack } from "@/shared/api";
import { playerEngine } from "@/features/player";
import { SharedProfileModal } from "@/features/profile";
import { onOpenProfileRequest } from "@/shared/utils/openProfile";

interface DeeplinkTarget {
  type: "artist" | "album" | "playlist" | "track" | "profile";
  id: string;
}

// opens shared entities arriving via liner:// deeplinks (main pre-validates)
export default function DeeplinkHandler() {
  const navigate = useNavigate();
  // a shared profile opens as a modal over whatever page is showing, so it is not a route
  const [profileUsername, setProfileUsername] = useState<string | null>(null);
  const [hasOpenedProfile, setHasOpenedProfile] = useState(false);
  if (profileUsername && !hasOpenedProfile) setHasOpenedProfile(true);

  useEffect(() => {
    const off = window.linerElectron?.onDeeplink((target: DeeplinkTarget) => {
      void (async () => {
        try {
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
              setProfileUsername(target.id);
              break;
          }
        } catch {
          // unknown id or offline, stay where we are
        }
      })();
    });
    return off;
  }, [navigate]);

  useEffect(() => onOpenProfileRequest(setProfileUsername), []);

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

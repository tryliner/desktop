import { useEffect, useState } from "react";
import {
  cachedArtistAvatar,
  loadArtistAvatar,
  sizedAvatarUrl,
} from "@/shared/artist/artistAvatar";

export interface WaveArtist {
  id: string;
  name: string;
  imageUrl?: string | null;
}

export default function WaveArtistAvatar({
  artist,
  initialClassName,
}: {
  artist: WaveArtist;
  initialClassName: string;
}) {
  const [loaded, setLoaded] = useState(
    () => cachedArtistAvatar(artist.id) ?? null,
  );
  const [broken, setBroken] = useState<string | null>(null);
  const url = artist.imageUrl || loaded;

  useEffect(() => {
    if (artist.imageUrl) return;
    let active = true;
    void loadArtistAvatar(artist.id).then((next) => {
      if (active) setLoaded(next);
    });
    return () => {
      active = false;
    };
  }, [artist.id, artist.imageUrl]);

  return url && broken !== url ? (
    <img
      src={sizedAvatarUrl(url, 128)}
      alt=""
      draggable={false}
      onError={() => setBroken(url)}
      className="h-full w-full object-cover"
    />
  ) : (
    <span
      className={`flex h-full w-full items-center justify-center font-[600] text-wave-text ${initialClassName}`}
    >
      {artist.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

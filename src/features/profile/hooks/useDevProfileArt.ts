import { useEffect, useState } from "react";

interface ProfileArt {
  bannerUrl: string | null;
  avatarUrl: string | null;
}

const NONE: ProfileArt = { bannerUrl: null, avatarUrl: null };

export function useDevProfileArt(): ProfileArt {
  const [art, setArt] = useState<ProfileArt>(NONE);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let alive = true;
    void Promise.all([
      import("../ui/fixtures/banner.webp"),
      import("../ui/fixtures/avatar.webp"),
    ]).then(([banner, avatar]) => {
      if (alive)
        setArt({ bannerUrl: banner.default, avatarUrl: avatar.default });
    });
    return () => {
      alive = false;
    };
  }, []);

  return art;
}

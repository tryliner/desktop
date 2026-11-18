interface ProfileArt {
  bannerUrl: string | null;
  avatarUrl: string | null;
}

const NONE: ProfileArt = { bannerUrl: null, avatarUrl: null };

export function useDevProfileArt(): ProfileArt {
  return NONE;
}

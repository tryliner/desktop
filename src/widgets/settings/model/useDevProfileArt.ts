interface ProfileArt {
  avatarUrl: string | null;
}

const NONE: ProfileArt = { avatarUrl: null };

export function useDevProfileArt(): ProfileArt {
  return NONE;
}

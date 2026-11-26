import { createContext, useContext } from "react";
import type { ProfileCard } from "../../model/types";

/**
 * The profile the modules belong to, for a module whose card is filled on the client (now
 * playing reads its owner's id, or the local player on the owner's own profile).
 */
export const ProfileOwnerContext = createContext<ProfileCard | null>(null);

export function useProfileOwner(): ProfileCard | null {
  return useContext(ProfileOwnerContext);
}

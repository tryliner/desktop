import { lazy } from "react";

export {
  default as ProfileModal,
  type ProfileModalProps,
} from "./ui/ProfileModal";
export { useDevProfileArt } from "./hooks/useDevProfileArt";
export type {
  ProfileCard,
  ProfileLinks,
  ProfileModule,
  ProfilePerson,
} from "./model/types";

export { default as ProfileModalTestButton } from "./ui/ProfileModalTestButton";

/** someone else's profile opened from a share link, read only */
export const SharedProfileModal = lazy(() => import("./ui/SharedProfileModal"));

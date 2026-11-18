import { lazy } from "react";

export {
  default as ProfileModal,
  type ProfileModalProps,
} from "./ui/ProfileModal";
export { NAME_FONT_CLASS } from "./ui/ProfileIdentity";
export { useDevProfileArt } from "./hooks/useDevProfileArt";
export type {
  ProfileCard,
  ProfileLinks,
  ProfileModule,
  ProfileNameFont,
  ProfilePerson,
} from "./model/types";

export const ProfileModalTestButton = lazy(
  () => import("./ui/ProfileModalTestButton"),
);

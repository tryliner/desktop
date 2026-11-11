import { lazy } from "react";

export {
  default as ProfileModal,
  type ProfileModalProps,
} from "./ui/ProfileModal";

export const ProfileButton = import.meta.env.DEV
  ? lazy(() => import("./ui/ProfileButton"))
  : null;

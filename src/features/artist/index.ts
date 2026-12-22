export { default as ArtistPage } from "./ui/ArtistPage";
export { default as ArtistDiscographyPage } from "./ui/ArtistDiscographyPage";
export { default as ArtistPageSkeleton } from "./ui/ArtistPageSkeleton";
export { default as ArtistLink, type ArtistLinkProps } from "./ui/ArtistLink";
export {
  default as ArtistAvatar,
  type ArtistAvatarProps,
} from "./ui/ArtistAvatar";
export { useArtistAvatar } from "./hooks/useArtistAvatar";
export {
  useArtistDiscography,
  type ArtistDiscographyViewModel,
  type DiscographyFilter,
  type DiscographyReleaseItem,
  type DiscographySort,
} from "./hooks/useArtistDiscography";
export { primaryArtistId, sizedAvatarUrl } from "./lib/artistAvatar";

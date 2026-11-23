import { isSoundCloudCatalogId } from "@/shared/media/soundcloud";

export interface SourceBadgeProps {
  trackId?: string;
  className?: string;
}

export function SourceBadge({ trackId, className = "" }: SourceBadgeProps) {
  if (!trackId || !isSoundCloudCatalogId(trackId)) return null;
  return (
    <svg
      role="img"
      aria-label="SoundCloud"
      width="22"
      height="13"
      viewBox="0 0 20 12"
      className={`shrink-0 text-text-secondary ${className}`}
    >
      <title>SoundCloud</title>
      <g fill="currentColor">
        <rect x="0.4" y="6.4" width="1.3" height="4" rx="0.65" />
        <rect x="2.9" y="4.6" width="1.3" height="5.8" rx="0.65" />
        <rect x="5.4" y="3.4" width="1.3" height="7" rx="0.65" />
        <path d="M8.2 10.4V3.7C9 3 10 2.5 11.1 2.5C13.3 2.5 15.1 4.1 15.4 6.2C15.7 6.1 16.1 6 16.5 6C18.4 6 19.6 7.4 19.6 8.3C19.6 9.5 18.7 10.4 17.5 10.4Z" />
      </g>
    </svg>
  );
}

export default SourceBadge;

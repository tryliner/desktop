import { memo } from "react";
import { CoverBannerSkeleton } from "@/features/covers/ui/CoverBanner";
import CoverImage from "@/features/covers/ui/CoverImage";
import type { CollectionPreview } from "@/features/collection/lib/collectionPreview";

const TRACK_TITLE_WIDTHS = [
  "w-[38%]",
  "w-[48%]",
  "w-[32%]",
  "w-[44%]",
  "w-[54%]",
  "w-[36%]",
  "w-[46%]",
  "w-[40%]",
];

const TRACK_ARTIST_WIDTHS = [
  "w-[22%]",
  "w-[28%]",
  "w-[18%]",
  "w-[24%]",
  "w-[30%]",
  "w-[20%]",
  "w-[26%]",
  "w-[22%]",
];

export interface CollectionPageSkeletonProps {
  className?: string;
  isAlbum?: boolean;
  preview?: CollectionPreview;
}

function CollectionPageSkeletonComponent({
  className = "",
  isAlbum = true,
  preview,
}: CollectionPageSkeletonProps) {
  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-transparent select-none ${className}`}
    >
      <div className="relative z-10 flex flex-col gap-[20px] h-full w-full min-h-0 box-border">
        <div className="shrink-0">
          <CoverBannerSkeleton
            colorSource={preview?.coverUrl}
            artwork={
              preview?.coverUrl ? (
                <CoverImage
                  src={preview.coverUrl}
                  alt=""
                  fill
                  sizes="280px"
                  className="object-cover object-center"
                  draggable={false}
                />
              ) : undefined
            }
            title={preview?.title}
            subtitle={preview?.subtitle}
          />
        </div>

        <div className="min-w-0 flex-1 min-h-0 overflow-hidden mx-[24px] mb-[8px] rounded-[14px] bg-border-alpha-14">
          <div className="flex flex-col">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-control p-[8px] h-[64px]"
              >
                <div className="flex items-center gap-[16px] min-w-0 flex-1">
                  {isAlbum ? (
                    <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center">
                      <div className="skeleton-shimmer h-[14px] w-[18px] rounded-[3px]" />
                    </div>
                  ) : (
                    <div className="skeleton-shimmer h-[48px] w-[48px] shrink-0 rounded-control" />
                  )}

                  <div className="min-w-0 flex flex-col gap-[6px] flex-1">
                    <div
                      className={`skeleton-shimmer h-[15px] ${TRACK_TITLE_WIDTHS[i % TRACK_TITLE_WIDTHS.length]} rounded-[4px]`}
                    />
                    <div
                      className={`skeleton-shimmer h-[13px] ${TRACK_ARTIST_WIDTHS[i % TRACK_ARTIST_WIDTHS.length]} rounded-[4px]`}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-[16px] pr-[8px]">
                  <div className="skeleton-shimmer h-[13px] w-[36px] rounded-[4px]" />
                  <div className="skeleton-shimmer h-[32px] w-[32px] rounded-control" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const CollectionPageSkeleton = memo(CollectionPageSkeletonComponent);
export default CollectionPageSkeleton;

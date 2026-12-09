import { PlaylistFill } from "@mingcute/react";
import { CoverImage } from "@/entities/cover";

export function PlaylistHeroCover({
  urls,
  title,
  likesCover,
}: {
  urls: string[];
  title: string;
  likesCover?: string;
}) {
  if (urls.length === 0 && !likesCover) {
    return (
      <div className="absolute inset-0 flex items-center justify-center">
        <PlaylistFill size={48} className="text-border-alpha-33" />
      </div>
    );
  }
  if (urls.length === 0) {
    return (
      <img
        src={likesCover}
        alt={title}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover select-none"
      />
    );
  }
  if (urls.length === 1) {
    return (
      <CoverImage
        src={urls[0]}
        alt={title}
        fill
        sizes="280px"
        className="object-cover"
        draggable={false}
        unoptimized
      />
    );
  }
  const cells = urls.slice(0, 4);
  return (
    <div className="absolute inset-0 grid grid-cols-2 gap-[1.5px] bg-border-alpha-8">
      {cells.map((url, i) => {
        const spanFull = cells.length === 3 && i === 0;
        return (
          <div
            key={i}
            className={`relative overflow-hidden${spanFull ? " row-span-2" : ""}`}
          >
            <CoverImage
              src={url}
              alt={`${title} cover ${i + 1}`}
              fill
              sizes="140px"
              className="object-cover"
              draggable={false}
              unoptimized
            />
          </div>
        );
      })}
    </div>
  );
}

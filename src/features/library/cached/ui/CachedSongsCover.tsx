import { useCachedCover } from "../../hooks/useLikesCover";
import { cn } from "@/shared/lib";

export default function CachedSongsCover({
  className,
}: {
  className?: string;
}) {
  const cover = useCachedCover();
  return (
    <img
      src={cover}
      alt=""
      draggable={false}
      className={cn("h-full w-full select-none object-cover", className)}
    />
  );
}

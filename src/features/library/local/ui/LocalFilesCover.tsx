import { useLocalFilesCover } from "../../hooks/useLikesCover";
import { cn } from "@/shared/lib";

interface LocalFilesCoverProps {
  className?: string;
}

export default function LocalFilesCover({ className }: LocalFilesCoverProps) {
  const cover = useLocalFilesCover();
  return (
    <img
      src={cover}
      alt=""
      draggable={false}
      className={cn("h-full w-full select-none object-cover", className)}
    />
  );
}

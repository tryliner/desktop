import type { Share } from "@/shared/contracts";
import { cn } from "@/shared/lib";
import { UserAvatar } from "@/shared/ui";
import { ShareArt } from "./ShareArt";

export function ShareCover({
  share,
  size,
  face,
  surface = "bg-[#e6e6eb] dark:bg-[#1a1a1b]",
}: {
  share: Share;
  size: number;
  face: number;
  surface?: string;
}) {
  return (
    <span className="relative shrink-0">
      <ShareArt
        kind={share.kind}
        artworkUrl={share.artworkUrl}
        size={size}
        radius={9}
      />
      <span
        className={cn(
          "absolute -right-[6px] -bottom-[4px] rounded-[8px] p-[2px]",
          surface,
        )}
      >
        <UserAvatar
          user={share.actor}
          size={face}
          className="rounded-[6px] border-0 !bg-[#cfcfd6] dark:!bg-[#3a3a3d]"
        />
      </span>
    </span>
  );
}

export function ShareFaces({ shares }: { shares: Share[] }) {
  const actors = [
    ...new Map(shares.map(({ actor }) => [actor.id, actor])).values(),
  ].slice(0, 3);
  return (
    <span className="flex shrink-0">
      {actors.map((actor, index) => (
        <UserAvatar
          key={actor.id}
          user={actor}
          size={22}
          className="rounded-[7px] border-0 !bg-[#cfcfd6] dark:!bg-[#3a3a3d]"
          style={{ marginLeft: index ? -6 : 0 }}
        />
      ))}
    </span>
  );
}

import type { ProfileBadge } from "@/shared/contracts";
import { cn } from "@/shared/lib";

function BadgeMark({ badge }: { badge: ProfileBadge }) {
  if (badge.iconUrl) {
    return (
      <img
        src={badge.iconUrl}
        alt=""
        draggable={false}
        className="size-5 shrink-0 object-contain select-none"
      />
    );
  }
  return (
    <span
      className="size-2.5 shrink-0 rounded-full bg-text-tertiary"
      style={badge.color ? { backgroundColor: badge.color } : undefined}
    />
  );
}

interface ProfileBadgesProps {
  badges: ProfileBadge[];
  labeled?: boolean;
}

export function ProfileBadges({ badges, labeled }: ProfileBadgesProps) {
  if (badges.length === 0) return null;
  return (
    <ul
      className={cn(
        "m-0 flex shrink-0 list-none items-center p-0",
        labeled ? "flex-wrap gap-1.5" : "gap-1",
      )}
    >
      {badges.map((badge) => (
        <li
          key={badge.id}
          title={badge.name}
          className={cn(
            "flex items-center",
            labeled &&
              "gap-1.5 rounded-control bg-fill px-2 py-1 text-caption font-[500] text-text-secondary",
          )}
        >
          <BadgeMark badge={badge} />
          {labeled ? badge.name : null}
        </li>
      ))}
    </ul>
  );
}

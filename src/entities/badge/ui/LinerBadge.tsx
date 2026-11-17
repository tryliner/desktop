import type { ReactNode } from "react";
import CrownIcon from "~icons/ph/crown-simple-fill";
import WaveIcon from "~icons/ph/wave-sine-bold";
import PencilIcon from "~icons/ph/pencil-simple-fill";
import ShieldIcon from "~icons/ph/shield-fill";
import HeartIcon from "~icons/ph/heart-fill";
import DiamondIcon from "~icons/ph/diamond-fill";
import { cn } from "@/shared/lib";
import type { ProfileBadge } from "@/shared/contracts";
import { badgeKindOf, type BadgeKind } from "../model/badgeKinds";
import "./badges.css";

const GLYPHS: Record<BadgeKind, ReactNode> = {
  owner: <CrownIcon className="liner-badge-glyph" />,
  team: <WaveIcon className="liner-badge-glyph" />,
  designer: <PencilIcon className="liner-badge-glyph" />,
  moderator: <ShieldIcon className="liner-badge-glyph" />,
  contributor: (
    <span className="liner-badge-code">
      &lt;/&gt;<span className="liner-badge-cursor">_</span>
    </span>
  ),
  creator: <span className="liner-badge-rec" />,
  patron: (
    <>
      <HeartIcon className="liner-badge-glyph" />
      <span className="liner-badge-spark" />
      <span className="liner-badge-spark" />
      <span className="liner-badge-spark" />
    </>
  ),
  booster: <DiamondIcon className="liner-badge-glyph" />,
  beta: (
    <>
      <span className="liner-badge-beta">β</span>
      <span className="liner-badge-bubble" />
      <span className="liner-badge-bubble" />
    </>
  ),
};

interface LinerBadgeProps {
  badge: ProfileBadge;
  size?: number;
  className?: string;
}

export function LinerBadge({ badge, size = 22, className }: LinerBadgeProps) {
  const kind = badgeKindOf(badge.id);

  return (
    <span
      data-tooltip={badge.name}
      aria-label={badge.name}
      role="img"
      className={cn(
        "liner-badge",
        kind ? `liner-badge--${kind}` : "liner-badge--role",
        size < 32 && "liner-badge--compact",
        className,
      )}
      style={
        {
          "--badge-size": `${size}px`,
          "--badge-role-color": badge.color ?? "#a1a1aa",
        } as React.CSSProperties
      }
    >
      {kind ? (
        GLYPHS[kind]
      ) : (
        <span className="liner-badge-initial">
          {badge.name.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );
}

interface LinerBadgesProps {
  badges: ProfileBadge[];
  size?: number;
  className?: string;
}

export function LinerBadges({ badges, size, className }: LinerBadgesProps) {
  if (badges.length === 0) return null;

  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-[6px]", className)}
    >
      {badges.map((badge) => (
        <LinerBadge key={badge.id} badge={badge} size={size} />
      ))}
    </span>
  );
}

import { cn } from "@/shared/lib";
import type { ProfileBadge } from "@/shared/contracts";
import { badgeKindOf, type BadgeKind } from "../model/badgeKinds";
import ICONS from "./badgeIcons.json";
import "./badges.css";

/*
 * Discord-style badges: a bare duotone glyph per role (Solar Bold Duotone,
 * CC BY 4.0, and the liner mark for the team) tinted in the role's colour,
 * all in one filled strip.
 */
type BadgeIcon = { viewBox: string; body: string; color: string };
const BADGE_ICONS: Record<BadgeKind | "role", BadgeIcon> = ICONS;

interface LinerBadgeProps {
  badge: ProfileBadge;
  /** px; leave it out inside a fitted strip to follow the text's cap height */
  size?: number;
  className?: string;
}

export function LinerBadge({ badge, size, className }: LinerBadgeProps) {
  const kind = badgeKindOf(badge.id);
  const icon = BADGE_ICONS[kind ?? "role"];
  // any other discord role: a sparkle in that role's own colour
  const color = kind ? icon.color : (badge.color ?? "#a1a1aa");

  return (
    <span
      data-tooltip={badge.name}
      aria-label={badge.name}
      role="img"
      className={cn(
        "liner-badge",
        kind ? `liner-badge--${kind}` : "liner-badge--role",
        className,
      )}
      style={
        {
          color,
          ...(size ? { "--badge-size": `${size}px` } : null),
        } as React.CSSProperties
      }
    >
      <svg
        viewBox={icon.viewBox}
        aria-hidden
        // static icon data shipped with the app, never user input
        dangerouslySetInnerHTML={{ __html: icon.body }}
      />
    </span>
  );
}

interface LinerBadgesProps {
  badges: ProfileBadge[];
  /**
   * px per badge. Leave it out to make the strip exactly as tall as the
   * capitals of the text beside it: give the strip that text's font through
   * `className` and it sizes itself in `cap` units.
   */
  size?: number;
  className?: string;
}

export function LinerBadges({ badges, size, className }: LinerBadgesProps) {
  if (badges.length === 0) return null;

  return (
    <span
      className={cn("liner-badges", !size && "liner-badges--fit", className)}
    >
      {badges.map((badge) => (
        <LinerBadge key={badge.id} badge={badge} size={size} />
      ))}
    </span>
  );
}

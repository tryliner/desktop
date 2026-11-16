import { useState, useMemo } from "react";
import { FaUser } from "react-icons/fa";
import { cn } from "@/shared/lib";

export interface UserAvatarProps {
  user?: {
    avatarUrl?: string | null;
    displayName?: string | null;
    username?: string | null;
    email?: string | null;
  } | null;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function UserAvatar({
  user,
  size = 36,
  className = "",
  style,
}: UserAvatarProps) {
  const [imgError, setImgError] = useState<string | null>(null);

  const initial = useMemo(() => {
    if (!user) return "";
    const name =
      user.displayName?.trim() ||
      user.username?.trim() ||
      user.email?.trim() ||
      "";
    return name ? name[0].toUpperCase() : "";
  }, [user]);

  // keyed by url so swapping to a new avatar after a broken one shows it again
  const hasImage = Boolean(user?.avatarUrl && imgError !== user.avatarUrl);

  return (
    <div
      className={cn(
        "rounded-item bg-border-alpha-14 flex items-center justify-center text-text-secondary border border-border-primary/50 flex-shrink-0 overflow-hidden select-none",
        className,
      )}
      style={{ width: size, height: size, ...style }}
    >
      {hasImage ? (
        <img
          src={user!.avatarUrl!}
          alt={user?.displayName || user?.username || "Avatar"}
          className="w-full h-full object-cover"
          onError={() => setImgError(user!.avatarUrl!)}
          draggable={false}
        />
      ) : initial ? (
        <span
          className="text-text-primary font-medium select-none"
          style={{ fontSize: Math.max(12, Math.floor(size * 0.42)) }}
        >
          {initial}
        </span>
      ) : (
        <FaUser size={Math.floor(size * 0.45)} />
      )}
    </div>
  );
}

export default UserAvatar;

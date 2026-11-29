import { UserAvatar } from "@/shared/ui";

export interface ProfileAvatarProps {
  displayName?: string | null;
  username?: string | null;
  title?: string | null;
  avatarUrl?: string | null;
}

export function ProfileAvatar({
  displayName,
  username,
  title,
  avatarUrl,
}: ProfileAvatarProps) {
  return (
    <UserAvatar
      user={{
        displayName: displayName || username || title?.replace(/^@+/, ""),
        username,
        avatarUrl: avatarUrl || null,
      }}
      size={48}
      className="shrink-0 rounded-full border-0 bg-fill-strong"
    />
  );
}

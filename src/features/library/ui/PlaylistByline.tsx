import { UserAvatar } from "@/shared/ui";
import { mediaUrl } from "@/shared/api";
import { requestOpenProfile } from "@/shared/utils/openProfile";

export interface PlaylistPerson {
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
}

export function PlaylistByline({
  person,
  prefix,
}: {
  person: PlaylistPerson;
  prefix?: string;
}) {
  const name = person.displayName || person.username;
  if (!name) return null;
  const username = person.username;

  return (
    <div className="flex min-w-0 items-center gap-[6px] text-body text-text-secondary">
      {prefix && <span className="shrink-0">{prefix}</span>}
      <button
        type="button"
        disabled={!username}
        onClick={() => username && requestOpenProfile(username)}
        className="flex min-w-0 items-center gap-[6px] border-0 bg-transparent p-0 font-[500] text-text-primary outline-none enabled:cursor-pointer"
      >
        <UserAvatar
          user={{
            ...person,
            avatarUrl: person.avatarUrl ? mediaUrl(person.avatarUrl) : null,
          }}
          size={20}
          className="!rounded-full !border-0"
        />
        <span className="truncate">{name}</span>
      </button>
    </div>
  );
}

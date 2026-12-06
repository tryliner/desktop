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
        className={`-my-[4px] flex h-[28px] min-w-0 items-center gap-[6px] rounded-full border-0 bg-transparent pr-[10px] pl-[4px] font-[500] text-text-primary outline-none transition-[background-color,scale] duration-200 ease-out enabled:cursor-pointer enabled:hover:bg-black/[0.07] enabled:focus-visible:bg-black/[0.07] enabled:active:scale-[0.97] dark:enabled:hover:bg-white/[0.12] dark:enabled:focus-visible:bg-white/[0.12] ${
          prefix ? "-ml-[2px]" : "-ml-[4px]"
        }`}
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

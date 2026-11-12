import { useTranslation } from "@/languages";
import Button from "@/shared/ui/Button";
import type { ProfileSticker } from "../../model/types";
import { ModuleCard, ModuleGlow } from "./ModuleCard";
import { StickerBoard } from "./StickerBoard";
import PlusBoldIcon from "~icons/ph/plus-bold";

interface EmptyWallProps {
  ownerName: string;
  onLeaveSticker?: () => void;
}

function EmptyWall({ ownerName, onLeaveSticker }: EmptyWallProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center gap-1 py-4 text-center">
      <span className="text-title font-[600] text-text-primary">
        {t("profile.wall_empty")}
      </span>
      <span className="text-body text-text-secondary">
        {t("profile.wall_empty_hint", { name: ownerName })}
      </span>
      <Button size="sm" onClick={onLeaveSticker} className="mt-3">
        <PlusBoldIcon width={14} height={14} />
        {t("profile.wall_leave")}
      </Button>
    </div>
  );
}

interface FriendsWallModuleProps {
  ownerName: string;
  total: number;
  stickers: ProfileSticker[];
  onLeaveSticker?: () => void;
}

export function FriendsWallModule({
  ownerName,
  total,
  stickers,
  onLeaveSticker,
}: FriendsWallModuleProps) {
  const { t } = useTranslation();
  const glow = stickers.find((sticker) => sticker.author.avatarUrl)?.author
    .avatarUrl;

  return (
    <ModuleCard
      title={t("profile.wall_title")}
      action={
        stickers.length ? (
          <span className="shrink-0 text-title text-text-secondary tabular-nums">
            {t("profile.wall_stickers", { count: total })}
          </span>
        ) : null
      }
      glow={glow ? <ModuleGlow src={glow} className="opacity-25" /> : null}
    >
      {stickers.length ? (
        <StickerBoard stickers={stickers} />
      ) : (
        <EmptyWall ownerName={ownerName} onLeaveSticker={onLeaveSticker} />
      )}
    </ModuleCard>
  );
}

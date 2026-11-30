import { useState } from "react";
import { LuEyeOff, LuUserX } from "react-icons/lu";
import { useTranslation } from "@/languages";
import { useHiddenStore } from "@/features/player";
import type { HiddenItem } from "@/shared/api";
import {
  DialogActions,
  DialogButton,
  DialogHeader,
  showToast,
} from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";

function HiddenRow({ item }: { item: HiddenItem }) {
  const { t } = useTranslation();
  const restore = useHiddenStore((state) => state.restore);
  const [busy, setBusy] = useState(false);
  const artist = item.track.artists[0]?.name ?? "";
  const isArtist = item.kind === "artist";
  const cover = item.track.cover?.url;

  return (
    <li className="flex min-w-0 items-center gap-[12px] rounded-item px-[8px] py-[6px] transition-colors hover:bg-fill">
      {cover && !isArtist ? (
        <img
          src={cover}
          alt=""
          draggable={false}
          loading="lazy"
          className="size-[40px] shrink-0 rounded-control object-cover"
        />
      ) : (
        <span className="flex size-[40px] shrink-0 items-center justify-center rounded-full bg-fill-strong text-text-tertiary">
          {isArtist ? <LuUserX size={18} /> : <LuEyeOff size={18} />}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-[2px] leading-tight">
        <span className="truncate text-label font-[500] text-text-primary">
          {isArtist ? artist : item.track.title}
        </span>
        <span className="truncate text-caption text-text-tertiary">
          {isArtist
            ? t("settings.hidden.artist")
            : `${t("settings.hidden.song")} · ${artist}`}
        </span>
      </span>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await restore(item.id);
          } catch {
            showToast(t("common.hide_failed"), "error");
            setBusy(false);
          }
        }}
        className="h-[30px] shrink-0 cursor-pointer rounded-control border-0 bg-fill-hover px-[12px] text-body font-[500] text-text-secondary transition-colors hover:bg-fill-strong hover:text-text-primary disabled:cursor-default disabled:opacity-60"
      >
        {t("settings.hidden.restore")}
      </button>
    </li>
  );
}

export default function HiddenRecommendationsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const items = useHiddenStore((state) => state.items);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
      maxWidth={440}
    >
      <div className="flex flex-col px-[20px] pb-[20px]">
        <DialogHeader
          className="mb-[14px]"
          title={t("settings.hidden.title")}
          description={t("settings.hidden.dialog_description")}
        />
        {items.length === 0 ? (
          <p className="m-0 py-[24px] text-center text-body text-text-tertiary">
            {t("settings.hidden.empty")}
          </p>
        ) : (
          <ul className="m-0 -mx-[8px] flex max-h-[360px] list-none flex-col overflow-y-auto p-0">
            {items.map((item) => (
              <HiddenRow key={item.id} item={item} />
            ))}
          </ul>
        )}
        <DialogActions className="mt-[16px]">
          <DialogButton onClick={onClose}>{t("common.close")}</DialogButton>
        </DialogActions>
      </div>
    </Dialog>
  );
}

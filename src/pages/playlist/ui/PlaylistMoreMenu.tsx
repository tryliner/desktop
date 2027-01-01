import { More1Fill, ShareForwardLine } from "@mingcute/react";
import {
  LuImageOff,
  LuImagePlus,
  LuPencil,
  LuTrash2,
  LuText,
  LuGlobe,
  LuLock,
} from "react-icons/lu";
import Button from "@/shared/ui/Button";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import { HERO_BUTTON_CLASS, HERO_GLASS_BUTTON_CLASS } from "@/shared/ui";
import { useModalStore } from "@/shared/library/modalStore";
import { useTranslation } from "@/languages";

interface PlaylistMoreMenuProps {
  decodedId: string | null;
  playlistTitle: string;
  playlistCoverUrl: string;
  isPublic: boolean;
  hasCustomCover: boolean;
  cover: { pick: () => void; remove: () => Promise<void> | void };
  onRename: () => void;
  onEditDescription: () => void;
  onShare: () => void;
  onChangeVisibility: (
    id: string,
    isPublic: boolean,
  ) => Promise<unknown> | void;
}

export function PlaylistMoreMenu({
  decodedId,
  playlistTitle,
  playlistCoverUrl,
  isPublic,
  hasCustomCover,
  cover,
  onRename,
  onEditDescription,
  onShare,
  onChangeVisibility,
}: PlaylistMoreMenuProps) {
  const { t } = useTranslation();
  return (
    <DropdownMenu
      trigger={
        <Button
          variant="secondary"
          className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} !w-[52px] !p-0 text-text-primary`}
          title={t("common.more")}
        >
          <More1Fill size={20} />
        </Button>
      }
      items={[
        {
          id: "rename",
          icon: <LuPencil size={15} />,
          label: t("common.rename"),
          onClick: onRename,
        },
        {
          id: "change-cover",
          icon: <LuImagePlus size={15} />,
          label: t("playlist.cover.change"),
          onClick: cover.pick,
        },
        ...(hasCustomCover
          ? [
              {
                id: "remove-cover",
                icon: <LuImageOff size={15} />,
                label: t("playlist.cover.remove"),
                onClick: () => void cover.remove(),
              },
            ]
          : []),
        {
          id: "edit-description",
          icon: <LuText size={15} />,
          label: t("common.edit_description"),
          onClick: onEditDescription,
        },
        {
          id: "visibility",
          icon: isPublic ? <LuLock size={15} /> : <LuGlobe size={15} />,
          label: t(isPublic ? "playlist.make_private" : "playlist.make_public"),
          onClick: () => {
            if (decodedId) void onChangeVisibility(decodedId, !isPublic);
          },
        },
        {
          id: "share",
          icon: <ShareForwardLine size={15} />,
          label: t("common.share"),
          onClick: onShare,
        },
        {
          id: "delete",
          icon: <LuTrash2 size={15} />,
          label: t("common.delete"),
          danger: true,
          onClick: () => {
            if (!decodedId) return;
            useModalStore.getState().openRemoveFromLibrary({
              id: decodedId,
              title: playlistTitle,
              coverUrl: playlistCoverUrl,
              type: "playlist",
              isOwned: true,
            });
          },
        },
      ]}
    />
  );
}

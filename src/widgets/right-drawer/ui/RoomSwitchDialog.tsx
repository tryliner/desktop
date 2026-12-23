import { useTranslation } from "@/languages";
import { useRoomSwitch } from "@/features/rooms";
import { DialogActions, DialogButton } from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";

const close = () => useRoomSwitch.setState({ go: null });

export function RoomSwitchDialog() {
  const { t } = useTranslation();
  const go = useRoomSwitch((state) => state.go);
  return (
    <Dialog
      open={go !== null}
      onOpenChange={(open) => (open ? undefined : close())}
      maxWidth={360}
      zIndex={260}
    >
      <div className="flex flex-col px-[20px] pb-[20px]" role="alertdialog">
        <h2 className="m-0 text-[17px] font-[600] leading-[1.25] tracking-[-0.01em] text-text-primary">
          {t("player.room.switch_title")}
        </h2>
        <p className="m-0 mt-[6px] text-[13px] leading-[1.45] text-text-tertiary">
          {t("player.room.switch_text")}
        </p>
        <DialogActions className="mt-[20px] !flex-nowrap">
          <DialogButton
            type="button"
            className="!min-w-0 !flex-auto"
            onClick={close}
          >
            {t("common.cancel")}
          </DialogButton>
          <DialogButton
            type="button"
            variant="primary"
            className="!min-w-0 !flex-auto"
            onClick={() => {
              close();
              go?.();
            }}
          >
            {t("player.room.switch")}
          </DialogButton>
        </DialogActions>
      </div>
    </Dialog>
  );
}

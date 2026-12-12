import { useTranslation } from "@/languages";
import { DialogActions, DialogButton } from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";

export function AccountConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? undefined : onClose())}
      maxWidth={400}
      zIndex={260}
    >
      <div className="flex flex-col px-[20px] pb-[20px]" role="alertdialog">
        <h2 className="m-0 text-[17px] font-[600] leading-[1.25] tracking-[-0.01em] text-text-primary">
          {title}
        </h2>
        <p className="m-0 mt-[6px] text-[13px] leading-[1.45] text-text-tertiary">
          {description}
        </p>
        <DialogActions className="mt-[20px] !flex-nowrap">
          <DialogButton
            type="button"
            className="!min-w-0 !flex-auto !px-[10px]"
            onClick={onClose}
          >
            {t("common.cancel")}
          </DialogButton>
          <DialogButton
            type="button"
            variant="danger"
            className="!min-w-0 !flex-auto !px-[10px]"
            onClick={onConfirm}
          >
            {confirmLabel}
          </DialogButton>
        </DialogActions>
      </div>
    </Dialog>
  );
}

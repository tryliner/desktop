import { useTranslation } from "@/languages";
import { DialogActions, DialogButton, DialogHeader } from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";

interface UnsavedChangesDialogProps {
  open: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
}

export function UnsavedChangesDialog({
  open,
  onKeepEditing,
  onDiscard,
}: UnsavedChangesDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? undefined : onKeepEditing())}
      maxWidth={420}
      zIndex={320}
    >
      <div className="flex flex-col gap-5 px-5 pb-5" role="alertdialog">
        <DialogHeader
          title={t("profile.unsaved_title")}
          description={t("profile.unsaved_description")}
        />
        <DialogActions>
          <DialogButton variant="primary" onClick={onKeepEditing}>
            {t("profile.unsaved_keep")}
          </DialogButton>
          <DialogButton variant="danger" onClick={onDiscard}>
            {t("profile.unsaved_discard")}
          </DialogButton>
        </DialogActions>
      </div>
    </Dialog>
  );
}

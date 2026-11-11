import { useState } from "react";
import { useTranslation } from "@/languages";
import type { UserPlaylist } from "@/shared/contracts";
import { DialogActions, DialogButton, DialogHeader } from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";

interface MakePublicDialogProps {
  playlist: UserPlaylist | null;
  onCancel: () => void;
  onConfirm: (playlist: UserPlaylist) => Promise<void>;
}

export function MakePublicDialog({
  playlist,
  onCancel,
  onConfirm,
}: MakePublicDialogProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!playlist) return;
    setBusy(true);
    try {
      await onConfirm(playlist);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={playlist !== null}
      onOpenChange={(next) => (next ? undefined : onCancel())}
      maxWidth={420}
      zIndex={320}
    >
      <div className="flex flex-col gap-5 px-5 pb-5" role="alertdialog">
        <DialogHeader
          title={t("profile.make_public_title", {
            title: playlist?.title ?? "",
          })}
          description={t("profile.make_public_description")}
        />
        <DialogActions>
          <DialogButton variant="primary" loading={busy} onClick={confirm}>
            {t("profile.make_public_confirm")}
          </DialogButton>
          <DialogButton variant="secondary" onClick={onCancel}>
            {t("common.cancel")}
          </DialogButton>
        </DialogActions>
      </div>
    </Dialog>
  );
}

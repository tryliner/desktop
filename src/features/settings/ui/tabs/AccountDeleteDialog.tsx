import { useState, type FormEvent } from "react";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
import { DialogActions, DialogButton } from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";
import TextInput from "@/shared/ui/TextInput";
import { AccountField, accountErrorKey } from "./AccountFormDialog";

export function AccountDeleteDialog({
  open,
  hasPassword,
  handle,
  onClose,
  onDeleted,
}: {
  open: boolean;
  hasPassword: boolean;
  handle: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setValue("");
      setError(null);
    }
  }

  const ready = hasPassword
    ? value.length > 0
    : value.trim().replace(/^@/, "").toLowerCase() ===
      handle.replace(/^@/, "").toLowerCase();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    setError(null);
    try {
      await api.deleteAccount(
        hasPassword ? { password: value } : { confirmation: value.trim() },
      );
      onDeleted();
    } catch (err) {
      setError(t(accountErrorKey(err)));
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next || busy ? undefined : onClose())}
      maxWidth={420}
      zIndex={260}
    >
      <form
        className="flex flex-col px-[20px] pb-[20px]"
        role="alertdialog"
        onSubmit={(event) => void submit(event)}
      >
        <h2 className="m-0 text-[17px] font-[600] leading-[1.25] tracking-[-0.01em] text-text-primary">
          {t("settings.account.delete.dialog_title")}
        </h2>
        <p className="m-0 mt-[6px] text-[13px] leading-[1.45] text-text-tertiary">
          {t("settings.account.delete.dialog_description")}
        </p>
        <div className="mt-[18px]">
          <AccountField
            label={
              hasPassword
                ? t("settings.account.password.current")
                : t("settings.account.delete.type_handle", { handle })
            }
          >
            <TextInput
              type={hasPassword ? "password" : "text"}
              autoFocus
              autoComplete={hasPassword ? "current-password" : "off"}
              hasError={Boolean(error)}
              className="border-transparent"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                if (error) setError(null);
              }}
            />
          </AccountField>
        </div>
        {error ? (
          <p
            role="alert"
            className="m-0 pt-[8px] text-caption leading-[18px] text-[#ff3b30] dark:text-[#ff453a]"
          >
            {error}
          </p>
        ) : null}
        <DialogActions className="mt-[16px] !flex-nowrap">
          <DialogButton
            type="button"
            className="!min-w-0 !flex-auto !px-[10px]"
            onClick={onClose}
            disabled={busy}
          >
            {t("common.cancel")}
          </DialogButton>
          <DialogButton
            type="submit"
            variant="danger"
            loading={busy}
            disabled={!ready}
            className="!min-w-0 !flex-auto !px-[10px]"
          >
            {t("settings.account.delete.submit")}
          </DialogButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

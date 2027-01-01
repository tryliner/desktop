import { useState } from "react";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
import TextInput from "@/shared/ui/TextInput";
import type { AuthUser } from "@/shared/contracts";
import {
  AccountField,
  AccountFormDialog,
  accountErrorKey,
} from "./AccountFormDialog";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AccountEmailDialog({
  open,
  currentEmail,
  onClose,
  onChanged,
}: {
  open: boolean;
  currentEmail: string;
  onClose: () => void;
  onChanged: (user: AuthUser) => void;
}) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setEmail("");
      setPassword("");
      setError(null);
    }
  }

  const submit = async () => {
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      return setError(t("settings.account.errors.invalid_email"));
    }
    if (trimmed.toLowerCase() === currentEmail.toLowerCase()) {
      return setError(t("settings.account.errors.same_email"));
    }
    if (!password)
      return setError(t("settings.account.errors.current_required"));
    setBusy(true);
    setError(null);
    try {
      onChanged(await api.changeAccountEmail({ email: trimmed, password }));
    } catch (err) {
      setError(t(accountErrorKey(err)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountFormDialog
      open={open}
      title={t("settings.account.email.dialog_title")}
      description={t("settings.account.email.dialog_description", {
        email: currentEmail,
      })}
      submitLabel={t("settings.account.email.submit")}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() => void submit()}
    >
      <AccountField label={t("settings.account.email.new")}>
        <TextInput
          type="email"
          size="sm"
          autoFocus
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (error) setError(null);
          }}
        />
      </AccountField>
      <AccountField label={t("settings.account.password.current")}>
        <TextInput
          type="password"
          size="sm"
          autoComplete="current-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (error) setError(null);
          }}
        />
      </AccountField>
    </AccountFormDialog>
  );
}

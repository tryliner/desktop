import { useState, type FormEvent } from "react";
import { useTranslation } from "@/languages";
import { ApiError } from "@/shared/api";
import { DialogActions, DialogButton } from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";
import TextInput from "@/shared/ui/TextInput";
import type { PendingSignUp } from "../hooks/useProviderSignIn";

const PROVIDER_NAMES = { google: "Google", discord: "Discord" } as const;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ERROR_KEYS: Record<string, string> = {
  INVALID_INPUT: "login.sign_up_email.errors.invalid",
  NETWORK_ACCOUNT_LIMIT: "login.sign_up_email.errors.network_limit",
  ATTEMPT_NOT_FOUND: "login.link.errors.expired",
  PROVIDER_ACCOUNT_TAKEN: "login.link.errors.taken",
};

function errorKey(error: unknown): string {
  if (error instanceof ApiError && error.code && ERROR_KEYS[error.code]) {
    return ERROR_KEYS[error.code]!;
  }
  if (error instanceof ApiError && error.status === 0) {
    return "login.link.errors.offline";
  }
  return "login.link.errors.unknown";
}

export function SignUpEmailDialog({
  signUp,
  onSubmit,
  onClose,
}: {
  signUp: PendingSignUp;
  onSubmit: (email: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [email, setEmail] = useState(signUp.emailHint ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const provider = PROVIDER_NAMES[signUp.provider];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError(t("login.sign_up_email.errors.invalid"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(trimmed);
    } catch (err) {
      setError(t(errorKey(err), { provider }));
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(next) => (next || busy ? undefined : onClose())}
      maxWidth={420}
      zIndex={260}
    >
      <form
        className="flex flex-col px-[20px] pb-[20px]"
        onSubmit={(event) => void submit(event)}
      >
        <h2 className="m-0 text-[17px] font-[600] leading-[1.25] tracking-[-0.01em] text-text-primary">
          {t("login.sign_up_email.title")}
        </h2>
        <p className="m-0 mt-[6px] text-[13px] leading-[1.45] text-text-tertiary">
          {t("login.sign_up_email.description", { provider })}
        </p>
        <label className="mt-[18px] flex flex-col gap-[6px]">
          <span className="text-caption font-[500] text-text-secondary">
            {t("login.sign_up_email.label")}
          </span>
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
        </label>
        <p
          role="alert"
          className="m-0 min-h-[18px] pt-[10px] text-caption leading-[18px] text-[#ff3b30] dark:text-[#ff453a]"
        >
          {error}
        </p>
        <DialogActions className="mt-[6px] !flex-nowrap">
          <DialogButton
            type="button"
            className="!min-w-0 !flex-auto !px-[10px]"
            disabled={busy}
            onClick={onClose}
          >
            {t("common.cancel")}
          </DialogButton>
          <DialogButton
            type="submit"
            variant="primary"
            loading={busy}
            className="!min-w-0 !flex-auto !px-[10px] dark:!bg-white dark:!text-black dark:hover:!bg-white/90"
          >
            {t("login.sign_up_email.submit")}
          </DialogButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

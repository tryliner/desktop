import { useState } from "react";
import { useTranslation } from "@/languages";
import { api, ApiError } from "@/shared/api";
import { ToggleSwitch } from "@/shared/ui";
import TextInput from "@/shared/ui/TextInput";
import {
  AccountField,
  AccountFormDialog,
  accountErrorKey,
} from "./AccountFormDialog";

const MIN_PASSWORD_LENGTH = 8;

type ResetState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; minutes: number }
  | { kind: "failed"; limited: boolean };

export function AccountPasswordDialog({
  open,
  hasPassword,
  email,
  onClose,
  onChanged,
}: {
  open: boolean;
  hasPassword: boolean;
  email: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [signOutOthers, setSignOutOthers] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reset, setReset] = useState<ResetState>({ kind: "idle" });
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setCurrent("");
      setNext("");
      setRepeat("");
      setSignOutOthers(true);
      setError(null);
      setReset({ kind: "idle" });
    }
  }

  const sendResetLink = async () => {
    setReset({ kind: "sending" });
    try {
      const accepted = await api.requestPasswordReset(email);
      setReset({ kind: "sent", minutes: accepted.expiresInMinutes });
    } catch (err) {
      setReset({
        kind: "failed",
        limited: err instanceof ApiError && err.status === 429,
      });
    }
  };

  const submit = async () => {
    if (hasPassword && !current)
      return setError(t("settings.account.errors.current_required"));
    if (next.length < MIN_PASSWORD_LENGTH) {
      return setError(t("settings.account.errors.too_short"));
    }
    if (next !== repeat) return setError(t("settings.account.errors.mismatch"));
    setBusy(true);
    setError(null);
    try {
      await api.changeAccountPassword({
        ...(hasPassword ? { currentPassword: current } : {}),
        newPassword: next,
        signOutOtherSessions: signOutOthers,
      });
      onChanged();
    } catch (err) {
      setError(t(accountErrorKey(err)));
    } finally {
      setBusy(false);
    }
  };

  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    if (error) setError(null);
  };

  return (
    <AccountFormDialog
      open={open}
      title={
        hasPassword
          ? t("settings.account.password.dialog_title")
          : t("settings.account.password.set_title")
      }
      description={
        hasPassword
          ? t("settings.account.password.dialog_description")
          : t("settings.account.password.set_description")
      }
      submitLabel={
        hasPassword
          ? t("settings.account.password.submit")
          : t("settings.account.password.set_submit")
      }
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() => void submit()}
    >
      {hasPassword ? (
        <AccountField label={t("settings.account.password.current")}>
          <TextInput
            type="password"
            size="sm"
            autoFocus
            autoComplete="current-password"
            value={current}
            onChange={(event) => edit(setCurrent)(event.target.value)}
          />
          {reset.kind === "sent" ? (
            <span className="text-caption leading-[17px] text-emerald-500">
              {t("settings.account.password.reset_sent", {
                email,
                minutes: reset.minutes,
              })}
            </span>
          ) : reset.kind === "failed" ? (
            <span className="text-caption leading-[17px] text-[#ff3b30] dark:text-[#ff453a]">
              {reset.limited
                ? t("settings.account.password.reset_limited")
                : t("settings.account.password.reset_failed")}
            </span>
          ) : (
            <button
              type="button"
              disabled={reset.kind === "sending"}
              onClick={() => void sendResetLink()}
              className="self-start cursor-pointer border-0 bg-transparent p-0 text-caption font-[500] text-text-tertiary transition-colors hover:text-text-primary disabled:cursor-default disabled:opacity-60"
            >
              {reset.kind === "sending"
                ? t("settings.account.password.reset_sending")
                : t("settings.account.password.forgot")}
            </button>
          )}
        </AccountField>
      ) : null}
      <AccountField label={t("settings.account.password.new")}>
        <TextInput
          type="password"
          size="sm"
          autoFocus={!hasPassword}
          autoComplete="new-password"
          placeholder={t("settings.account.password.new_hint")}
          value={next}
          onChange={(event) => edit(setNext)(event.target.value)}
        />
      </AccountField>
      <AccountField label={t("settings.account.password.repeat")}>
        <TextInput
          type="password"
          size="sm"
          autoComplete="new-password"
          value={repeat}
          onChange={(event) => edit(setRepeat)(event.target.value)}
        />
      </AccountField>
      <div className="flex items-center justify-between gap-[12px] rounded-[12px] bg-fill px-[14px] py-[10px]">
        <span className="text-[13px] font-[500] text-text-primary">
          {t("settings.account.password.sign_out_others")}
        </span>
        <ToggleSwitch
          checked={signOutOthers}
          onChange={setSignOutOthers}
          ariaLabel={t("settings.account.password.sign_out_others")}
        />
      </div>
    </AccountFormDialog>
  );
}

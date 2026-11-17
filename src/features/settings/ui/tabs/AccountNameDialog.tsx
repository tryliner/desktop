import { useState } from "react";
import { useTranslation } from "@/languages";
import { useUsernameAvailability } from "@/features/auth";
import { api, ApiError } from "@/shared/api";
import type { AuthUser } from "@/shared/contracts";
import { cn } from "@/shared/lib";
import TextInput from "@/shared/ui/TextInput";
import { AccountField, AccountFormDialog } from "./AccountFormDialog";

const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;
const MAX_NAME_LENGTH = 64;

const ERROR_KEYS: Record<string, string> = {
  USERNAME_TAKEN: "settings.account.name.errors.taken",
  INVALID_USERNAME: "settings.account.name.errors.invalid_username",
  INVALID_INPUT: "settings.account.name.errors.empty_name",
};

function normalizeUsername(value: string): string {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

type HandleState = "same" | "invalid" | "checking" | "available" | "taken";

export function AccountNameDialog({
  open,
  user,
  onClose,
  onSaved,
}: {
  open: boolean;
  user: AuthUser;
  onClose: () => void;
  onSaved: (user: AuthUser) => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(user.displayName ?? "");
  const [handle, setHandle] = useState(user.username ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName(user.displayName ?? "");
      setHandle(user.username ?? "");
      setError(null);
    }
  }

  const candidate = normalizeUsername(handle);
  const sameHandle = candidate === (user.username ?? "");
  const valid = USERNAME_PATTERN.test(candidate);
  const availability = useUsernameAvailability(
    candidate,
    open && valid && !sameHandle,
  );
  const handleState: HandleState = sameHandle
    ? "same"
    : !valid
      ? "invalid"
      : availability === "taken"
        ? "taken"
        : availability === "available"
          ? "available"
          : "checking";

  const trimmedName = name.trim();
  const nameChanged = trimmedName !== (user.displayName ?? "");

  const submit = async () => {
    if (!trimmedName) {
      return setError(t("settings.account.name.errors.empty_name"));
    }
    if (handleState === "invalid") {
      return setError(t("settings.account.name.errors.invalid_username"));
    }
    if (handleState === "taken") {
      return setError(t("settings.account.name.errors.taken"));
    }
    if (!nameChanged && sameHandle) {
      onClose();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let next: AuthUser = user;
      if (nameChanged) {
        await api.saveProfileIdentity({ displayName: trimmedName });
        next = { ...next, displayName: trimmedName };
      }
      if (!sameHandle) next = await api.changeUsername(candidate);
      onSaved({ ...next, displayName: trimmedName });
    } catch (err) {
      const code = err instanceof ApiError ? err.code : undefined;
      setError(
        t(
          (code && ERROR_KEYS[code]) ??
            (err instanceof ApiError && err.status === 0
              ? "settings.account.errors.offline"
              : "settings.account.errors.unknown"),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const hint = {
    same: t("settings.account.name.handle_current"),
    invalid: t("settings.account.name.handle_rules"),
    checking: t("settings.account.name.handle_checking"),
    available: t("settings.account.name.handle_available"),
    taken: t("settings.account.name.handle_taken"),
  }[handleState];

  return (
    <AccountFormDialog
      open={open}
      title={t("settings.account.name.dialog_title")}
      description={t("settings.account.name.dialog_description")}
      submitLabel={t("settings.account.name.submit")}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() => void submit()}
    >
      <AccountField label={t("settings.account.name.display_name")}>
        <TextInput
          size="sm"
          autoFocus
          maxLength={MAX_NAME_LENGTH}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError(null);
          }}
        />
      </AccountField>
      <AccountField label={t("settings.account.name.handle")}>
        <TextInput
          size="sm"
          autoComplete="username"
          spellCheck={false}
          hasError={
            handleState === "taken" ||
            (handleState === "invalid" && candidate.length > 0)
          }
          icon={<span className="text-body text-text-tertiary">@</span>}
          value={handle}
          onChange={(event) => {
            setHandle(event.target.value.replace(/^@+/, "").toLowerCase());
            if (error) setError(null);
          }}
        />
        <span
          aria-live="polite"
          className={cn(
            "text-caption leading-[17px]",
            handleState === "available" && "text-emerald-500",
            handleState === "taken" && "text-[#ff3b30] dark:text-[#ff453a]",
            (handleState === "same" ||
              handleState === "checking" ||
              handleState === "invalid") &&
              "text-text-tertiary",
          )}
        >
          {hint}
        </span>
      </AccountField>
    </AccountFormDialog>
  );
}

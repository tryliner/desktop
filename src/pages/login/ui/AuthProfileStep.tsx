import { motion } from "framer-motion";
import TextInput from "@/shared/ui/TextInput";
import { useTranslation } from "@/languages";
import type { AuthForm } from "../model/useAuthForm";

export function AuthProfileStep({ form }: { form: AuthForm }) {
  const {
    username,
    setUsername,
    displayName,
    setDisplayName,
    submitting,
    error,
    setError,
    errorField,
    usernameStatus,
    usernameTaken,
    usernameHasError,
    usernameMessageId,
  } = form;
  const { t } = useTranslation();
  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{
        duration: 0.18,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="overflow-hidden flex flex-col"
    >
      <label
        className="mb-[7px] block text-caption font-[500] text-text-secondary"
        htmlFor="auth-username"
      >
        {t("login.label_username")}
      </label>
      <TextInput
        id="auth-username"
        autoFocus
        type="text"
        autoCapitalize="none"
        spellCheck={false}
        autoComplete="username"
        placeholder={t("login.placeholder_username")}
        value={username}
        icon={
          <span className="text-label font-medium text-text-tertiary select-none">
            @
          </span>
        }
        hasError={usernameHasError}
        aria-invalid={usernameHasError}
        aria-describedby={usernameMessageId}
        onChange={(event) => {
          setUsername(
            event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""),
          );
          if (error) setError("");
        }}
        className="border-0 bg-fill dark:bg-white/[0.05]"
        disabled={submitting}
      />
      {(error && errorField === "username") || usernameTaken ? (
        <span
          id="auth-form-error"
          role="alert"
          className="mt-1 text-[11px] font-[500] text-accent-primary"
        >
          {error && errorField === "username"
            ? error
            : t("login.errors.username_taken")}
        </span>
      ) : (
        <span
          id="auth-username-hint"
          aria-live="polite"
          className="mt-1 text-[11px] text-text-tertiary"
        >
          {usernameStatus === "checking"
            ? t("login.username_checking")
            : usernameStatus === "available"
              ? t("login.username_available")
              : t("login.username_hint")}
        </span>
      )}

      <label
        className="mb-[7px] mt-[14px] block text-caption font-[500] text-text-secondary"
        htmlFor="auth-display-name"
      >
        {t("login.label_display_name")}
      </label>
      <TextInput
        id="auth-display-name"
        type="text"
        autoComplete="name"
        placeholder={t("login.placeholder_display_name")}
        maxLength={64}
        value={displayName}
        hasError={Boolean(error) && errorField !== "username"}
        aria-invalid={Boolean(error) && errorField !== "username"}
        aria-describedby={error ? "auth-form-error" : undefined}
        onChange={(event) => {
          setDisplayName(event.target.value);
          if (error) setError("");
        }}
        className="border-0 bg-fill dark:bg-white/[0.05]"
        disabled={submitting}
      />
    </motion.div>
  );
}

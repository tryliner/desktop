import { AnimatePresence, motion } from "framer-motion";
import { EyeLine, EyeCloseLine, MailSendLine } from "@mingcute/react";
import TextInput from "@/shared/ui/TextInput";
import { useTranslation } from "@/languages";
import type { AuthForm } from "../model/useAuthForm";

export function AuthCredentialsStep({ form }: { form: AuthForm }) {
  const {
    mode,
    resetSentMinutes,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword,
    setShowPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    submitting,
    error,
    setError,
    selectMode,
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
      {mode === "forgot" && resetSentMinutes !== null ? (
        <div className="flex items-start gap-[12px] rounded-item bg-fill px-[14px] py-[12px]">
          <MailSendLine
            size={20}
            className="mt-[1px] shrink-0 text-text-primary"
          />
          <div className="flex min-w-0 flex-col gap-[3px]">
            <span className="text-body font-[600] text-text-primary">
              {t("login.reset_sent_card_title")}
            </span>
            <span className="truncate text-body text-text-secondary">
              {email.trim()}
            </span>
            <span className="text-caption leading-[1.4] text-text-tertiary">
              {t("login.reset_sent_card_hint")}
            </span>
          </div>
        </div>
      ) : (
        <>
          <label
            className="mb-[7px] text-caption font-[500] text-text-secondary"
            htmlFor="auth-email"
          >
            {t("login.label_email")}
          </label>
          <TextInput
            id="auth-email"
            autoFocus
            type="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="email"
            placeholder={t("login.placeholder_email")}
            value={email}
            hasError={Boolean(error)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "auth-form-error" : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError("");
            }}
            className="border-0 bg-fill dark:bg-white/[0.05]"
            disabled={submitting || resetSentMinutes !== null}
          />
        </>
      )}

      <AnimatePresence initial={false}>
        {mode !== "forgot" && (
          <motion.div
            key="password"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{
              duration: 0.18,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="overflow-hidden flex flex-col"
          >
            <div className="mb-[7px] mt-[15px] flex items-center justify-between">
              <label
                className="text-caption font-[500] text-text-secondary"
                htmlFor="auth-password"
              >
                {t("login.label_password")}
              </label>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => selectMode("forgot")}
                  disabled={submitting}
                  className="cursor-pointer rounded-xs border-none bg-transparent p-0 text-caption font-[500] text-text-tertiary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text-primary"
                >
                  {t("login.forgot_password")}
                </button>
              )}
            </div>
            <TextInput
              id="auth-password"
              type={showPassword ? "text" : "password"}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              placeholder={
                mode === "login"
                  ? t("login.placeholder_password")
                  : t("login.placeholder_password_new")
              }
              value={password}
              hasError={Boolean(error)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "auth-form-error" : undefined}
              onChange={(event) => {
                setPassword(event.target.value);
                if (error) setError("");
              }}
              className="border-0 bg-fill dark:bg-white/[0.05]"
              disabled={submitting}
              rightSlot={
                <button
                  type="button"
                  aria-label={
                    showPassword
                      ? t("login.hide_password")
                      : t("login.show_password")
                  }
                  onClick={() => setShowPassword((v) => !v)}
                  className="flex h-7 w-7 items-center justify-center rounded-item text-text-tertiary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text-secondary cursor-pointer"
                >
                  {showPassword ? (
                    <EyeCloseLine className="h-4 w-4" />
                  ) : (
                    <EyeLine className="h-4 w-4" />
                  )}
                </button>
              }
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {mode === "register" && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{
              duration: 0.18,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="overflow-hidden"
          >
            <label
              className="mb-[7px] mt-[15px] block text-caption font-[500] text-text-secondary"
              htmlFor="auth-confirm"
            >
              {t("login.label_confirm_password")}
            </label>
            <TextInput
              id="auth-confirm"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder={t("login.placeholder_confirm")}
              value={confirmPassword}
              hasError={Boolean(error)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "auth-form-error" : undefined}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (error) setError("");
              }}
              className="border-0 bg-fill dark:bg-white/[0.05]"
              disabled={submitting}
              rightSlot={
                <button
                  type="button"
                  aria-label={
                    showConfirmPassword
                      ? t("login.hide_password")
                      : t("login.show_password")
                  }
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  className="flex h-7 w-7 items-center justify-center rounded-item text-text-tertiary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text-secondary cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <EyeCloseLine className="h-4 w-4" />
                  ) : (
                    <EyeLine className="h-4 w-4" />
                  )}
                </button>
              }
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

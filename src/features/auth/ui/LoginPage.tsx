import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Button from "@/shared/ui/Button";
import TextInput from "@/shared/ui/TextInput";
import {
  EyeLine,
  EyeCloseLine,
  ArrowLeftLine,
  MailSendLine,
} from "@mingcute/react";
import WindowControls from "@/features/navigation/ui/WindowControls";
import LoginBrandPanel from "./LoginBrandPanel";
import LoginBackdrop from "./LoginBackdrop";
import { ProviderSignInButtons } from "./ProviderSignInButtons";
import { useWindowState } from "@/features/navigation/hooks/useWindowState";
import {
  authErrorMessage,
  getAuthErrorCode,
  useAuthStore,
} from "../store/authStore";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { EMAIL_RE, requestResetLink } from "../lib/passwordReset";
import { useUsernameAvailability } from "../hooks/useUsernameAvailability";
const USERNAME_RE = /^[a-z0-9_]{3,30}$/;

export default function LoginPage() {
  const navigate = useNavigate();
  const { isEdgeToEdge } = useWindowState();
  const login = useAuthStore((state) => state.login);
  const register = useAuthStore((state) => state.register);
  const { t } = useTranslation();
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  // minutes the link stays open, once the reset request was taken
  const [resetSentMinutes, setResetSentMinutes] = useState<number | null>(null);
  const [registerStep, setRegisterStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<
    "username" | "displayName" | null
  >(null);
  const usernameStatus = useUsernameAvailability(
    username,
    mode === "register" && registerStep === 2,
  );
  const usernameTaken = usernameStatus === "taken";
  const usernameHasError =
    usernameTaken || (Boolean(error) && errorField !== "displayName");
  const usernameMessageId =
    (error && errorField !== "displayName") || usernameTaken
      ? "auth-form-error"
      : "auth-username-hint";

  const selectMode = (next: "login" | "register" | "forgot") => {
    if (submitting || next === mode) return;
    setMode(next);
    setRegisterStep(1);
    setResetSentMinutes(null);
    setError("");
    setConfirmPassword("");
  };

  const resolveErrorMessage = (nextError: unknown): string =>
    resolveErrorCode(getAuthErrorCode(nextError), nextError);

  const resolveErrorCode = (code: string, nextError: unknown): string => {
    if (code === "server_unavailable")
      return t("login.errors.server_unavailable");
    if (code === "server_error") return t("login.errors.server_error");
    if (code === "invalid_credentials")
      return t("login.errors.invalid_credentials");
    if (code === "email_already_used")
      return t("login.errors.email_already_used");
    if (code === "username_taken") return t("login.errors.username_taken");
    if (code === "invalid_username") return t("login.errors.username_invalid");
    if (code === "invalid_input")
      return t("login.errors.display_name_required");
    if (code === "human_check_cancelled")
      return t("login.errors.human_check_cancelled");
    if (code === "human_check_failed")
      return t("login.errors.human_check_failed");
    if (code === "rate_limited") return t("common.error_too_many");
    return authErrorMessage(nextError);
  };

  const handleStep1Continue = () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(normalizedEmail)) {
      setError(t("login.errors.email_invalid"));
      return;
    }
    if (password.length < 8) {
      setError(t("login.errors.password_min_8"));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("login.errors.password_mismatch"));
      return;
    }
    setError("");

    // Provide friendly suggestions from email prefix if fields are empty
    if (!username) {
      const autoHandle = normalizedEmail
        .split("@")[0]
        ?.replace(/[^a-z0-9_]/g, "")
        .slice(0, 30);
      if (autoHandle && autoHandle.length >= 3) {
        setUsername(autoHandle);
      }
    }
    if (!displayName) {
      const autoName = normalizedEmail.split("@")[0];
      if (autoName) {
        setDisplayName(autoName);
      }
    }

    setRegisterStep(2);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setErrorField(null);

    if (mode === "forgot") {
      if (resetSentMinutes !== null) return;
      if (!EMAIL_RE.test(email.trim().toLowerCase())) {
        setError(t("login.errors.email_invalid"));
        return;
      }
      setSubmitting(true);
      setError("");
      try {
        const outcome = await requestResetLink(email);
        if (outcome.kind === "sent")
          setResetSentMinutes(outcome.expiresInMinutes);
        else if (outcome.kind === "invalid_email")
          setError(t("login.errors.email_invalid"));
        else setError(resolveErrorCode(outcome.code, outcome.error));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === "login") {
      const normalizedEmail = email.trim().toLowerCase();
      if (!EMAIL_RE.test(normalizedEmail)) {
        setError(t("login.errors.email_invalid"));
        return;
      }
      if (password.length < 8) {
        setError(t("login.errors.password_min_8"));
        return;
      }
      setSubmitting(true);
      setError("");
      try {
        await login(normalizedEmail, password);
        navigate("/", { replace: true });
      } catch (nextError) {
        setError(resolveErrorMessage(nextError));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // mode === "register"
    if (registerStep === 1) {
      handleStep1Continue();
      return;
    }

    // registerStep === 2
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();
    const cleanDisplayName = displayName.trim();

    if (!USERNAME_RE.test(normalizedUsername)) {
      setErrorField("username");
      setError(t("login.errors.username_invalid"));
      return;
    }
    if (usernameTaken) {
      setErrorField("username");
      setError(t("login.errors.username_taken"));
      return;
    }
    if (!cleanDisplayName) {
      setErrorField("displayName");
      setError(t("login.errors.display_name_required"));
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await register(
        normalizedEmail,
        password,
        normalizedUsername,
        cleanDisplayName,
      );
      navigate("/", { replace: true });
    } catch (nextError) {
      const code = getAuthErrorCode(nextError);
      if (code === "email_already_used") {
        setRegisterStep(1);
        setError(t("login.errors.email_already_used"));
      } else {
        if (code === "username_taken" || code === "invalid_username")
          setErrorField("username");
        if (code === "invalid_input") setErrorField("displayName");
        setError(resolveErrorMessage(nextError));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const heading =
    mode === "forgot"
      ? resetSentMinutes !== null
        ? t("login.reset_sent_title")
        : t("login.reset_title")
      : mode === "login"
        ? t("login.auth_title_login")
        : registerStep === 1
          ? t("login.auth_title_register")
          : t("login.profile_setup_title");
  const subheading =
    mode === "forgot"
      ? resetSentMinutes !== null
        ? t("login.reset_sent_subtitle", { minutes: resetSentMinutes })
        : t("login.reset_subtitle")
      : mode === "login"
        ? t("login.auth_subtitle_login")
        : registerStep === 1
          ? t("login.auth_subtitle_register")
          : t("login.profile_setup_subtitle");

  return (
    <main
      className={cn(
        "relative flex h-full w-full items-center justify-center overflow-hidden bg-bg-primary",
        isEdgeToEdge
          ? "rounded-none border-0"
          : "rounded-item border border-border-primary",
      )}
    >
      <LoginBackdrop edgeToEdge={isEdgeToEdge} />

      <WindowControls variant="glass" isFullscreen />

      <section className="relative z-10 mx-4 my-auto grid max-h-[calc(100%-48px)] w-full max-w-[780px] grid-cols-[300px_1fr] gap-[8px] overflow-y-auto rounded-panel border border-border-primary bg-bg-panel p-[8px]">
        <LoginBrandPanel title={heading} subtitle={subheading} />

        <div className="flex w-full flex-col px-[28px] pb-[22px] pt-[26px]">
          <div className="flex flex-col pb-6">
            <div className="w-full">
              <div className="flex gap-[8px]">
                {(
                  [
                    { id: "login", label: t("login.btn_sign_in") },
                    { id: "register", label: t("login.btn_create_account") },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectMode(item.id)}
                    className={`h-[38px] flex-1 cursor-pointer rounded-[10px] border-none text-[13.5px] font-[500] transition-colors duration-150 ${
                      mode === item.id ||
                      (item.id === "login" && mode === "forgot")
                        ? "bg-btn-primary-bg text-btn-primary-text"
                        : "bg-bg-elevated text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <form
                noValidate
                onSubmit={submit}
                className="mt-[22px] flex flex-col"
              >
                <AnimatePresence initial={false}>
                  {mode !== "register" || registerStep === 1 ? (
                    <motion.div
                      key="step-credentials"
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
                            aria-describedby={
                              error ? "auth-form-error" : undefined
                            }
                            onChange={(event) => {
                              setEmail(event.target.value);
                              if (error) setError("");
                            }}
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
                                mode === "login"
                                  ? "current-password"
                                  : "new-password"
                              }
                              placeholder={
                                mode === "login"
                                  ? t("login.placeholder_password")
                                  : t("login.placeholder_password_new")
                              }
                              value={password}
                              hasError={Boolean(error)}
                              aria-invalid={Boolean(error)}
                              aria-describedby={
                                error ? "auth-form-error" : undefined
                              }
                              onChange={(event) => {
                                setPassword(event.target.value);
                                if (error) setError("");
                              }}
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
                              aria-describedby={
                                error ? "auth-form-error" : undefined
                              }
                              onChange={(event) => {
                                setConfirmPassword(event.target.value);
                                if (error) setError("");
                              }}
                              disabled={submitting}
                              rightSlot={
                                <button
                                  type="button"
                                  aria-label={
                                    showConfirmPassword
                                      ? t("login.hide_password")
                                      : t("login.show_password")
                                  }
                                  onClick={() =>
                                    setShowConfirmPassword((v) => !v)
                                  }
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
                  ) : (
                    <motion.div
                      key="step-profile"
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
                            event.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9_]/g, ""),
                          );
                          if (error) setError("");
                        }}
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
                        // the api refuses a longer display name (400)
                        maxLength={64}
                        value={displayName}
                        hasError={Boolean(error) && errorField !== "username"}
                        aria-invalid={
                          Boolean(error) && errorField !== "username"
                        }
                        aria-describedby={error ? "auth-form-error" : undefined}
                        onChange={(event) => {
                          setDisplayName(event.target.value);
                          if (error) setError("");
                        }}
                        disabled={submitting}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="min-h-[22px] py-[6px]">
                  {mode === "forgot" && resetSentMinutes !== null && (
                    <p role="status" className="sr-only">
                      {subheading}
                    </p>
                  )}
                  <AnimatePresence mode="wait" initial={false}>
                    {error && errorField !== "username" && (
                      <motion.p
                        key={error}
                        id="auth-form-error"
                        role="alert"
                        initial={{ opacity: 0, y: -3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="m-0 text-caption font-[500] leading-[1.4] text-accent-primary"
                      >
                        {error}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                {/* Submit / Action buttons */}
                <AnimatePresence initial={false}>
                  {mode === "forgot" ? (
                    resetSentMinutes !== null ? (
                      <motion.div
                        key="reset-sent-footer"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{
                          duration: 0.18,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="overflow-hidden"
                      >
                        <Button
                          type="button"
                          onClick={() => selectMode("login")}
                          className="mt-[2px] w-full"
                        >
                          {t("login.btn_back_to_sign_in")}
                        </Button>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="reset-footer"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{
                          duration: 0.18,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="overflow-hidden"
                      >
                        <div className="mt-[2px] flex items-center gap-[10px]">
                          <Button
                            type="button"
                            variant="outline"
                            disabled={submitting}
                            onClick={() => selectMode("login")}
                            className="w-[110px] shrink-0"
                          >
                            <ArrowLeftLine className="h-4 w-4" />
                            <span className="relative -left-[1.5px] top-[1px]">
                              {t("login.btn_back")}
                            </span>
                          </Button>
                          <Button
                            type="submit"
                            disabled={submitting}
                            className="flex-1"
                          >
                            {submitting ? (
                              <>
                                <span className="h-[14px] w-[14px] animate-spin rounded-full border-2 border-current border-t-transparent" />
                                <span>{t("login.btn_sending_link")}</span>
                              </>
                            ) : (
                              t("login.btn_send_link")
                            )}
                          </Button>
                        </div>
                      </motion.div>
                    )
                  ) : mode === "login" ? (
                    <motion.div
                      key="login-footer"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{
                        duration: 0.18,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="overflow-hidden"
                    >
                      <Button
                        type="submit"
                        disabled={submitting}
                        className="mt-[2px] w-full"
                      >
                        {submitting ? (
                          <>
                            <span className="h-[14px] w-[14px] animate-spin rounded-full border-2 border-current border-t-transparent" />
                            <span>{t("login.btn_signing_in")}</span>
                          </>
                        ) : (
                          t("login.btn_sign_in")
                        )}
                      </Button>
                    </motion.div>
                  ) : registerStep === 1 ? (
                    <motion.div
                      key="register-step1-footer"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{
                        duration: 0.18,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="overflow-hidden"
                    >
                      <Button
                        type="submit"
                        disabled={submitting}
                        className="mt-[2px] w-full"
                      >
                        {t("login.btn_continue")}
                      </Button>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="register-step2-footer"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{
                        duration: 0.18,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="overflow-hidden"
                    >
                      <div className="mt-[2px] flex items-center gap-[10px]">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={submitting}
                          onClick={() => {
                            setError("");
                            setRegisterStep(1);
                          }}
                          className="w-[110px] shrink-0"
                        >
                          <ArrowLeftLine className="h-4 w-4" />
                          <span className="relative -left-[1.5px] top-[1px]">
                            {t("login.btn_back")}
                          </span>
                        </Button>
                        <Button
                          type="submit"
                          disabled={submitting || usernameTaken}
                          className="flex-1"
                        >
                          {submitting ? (
                            <>
                              <span className="h-[14px] w-[14px] animate-spin rounded-full border-2 border-current border-t-transparent" />
                              <span>{t("login.btn_creating_account")}</span>
                            </>
                          ) : (
                            t("login.btn_create_account")
                          )}
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </form>
              {mode === "login" ||
              (mode === "register" && registerStep === 1) ? (
                <ProviderSignInButtons
                  disabled={submitting}
                  onSignedIn={() => navigate("/", { replace: true })}
                />
              ) : null}
            </div>
          </div>

          {/* Bottom: legal warning */}
          <p className="m-0 shrink-0 text-center text-[11px] leading-[1.5] text-text-tertiary">
            {t("login.legal")}{" "}
            <a
              href="https://tryliner.fun/terms"
              target="_blank"
              rel="noreferrer"
              className="text-text-secondary underline underline-offset-2 hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text-primary rounded-xs transition-colors"
            >
              {t("login.legal_tos")}
            </a>{" "}
            {t("login.legal_and")}{" "}
            <a
              href="https://tryliner.fun/privacy"
              target="_blank"
              rel="noreferrer"
              className="text-text-secondary underline underline-offset-2 hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text-primary rounded-xs transition-colors"
            >
              {t("login.legal_pp")}
            </a>
            .
          </p>
        </div>
      </section>
    </main>
  );
}

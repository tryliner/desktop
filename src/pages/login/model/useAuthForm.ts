import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { dismissToast, showToast } from "@/shared/ui";
import {
  authErrorMessage,
  getAuthErrorCode,
  useAuthStore,
} from "@/features/auth/store/authStore";
import { useTranslation } from "@/languages";
import { EMAIL_RE, requestResetLink } from "@/features/auth/lib/passwordReset";
import { useUsernameAvailability } from "@/features/auth";

const USERNAME_RE = /^[a-z0-9_]{3,30}$/;

export type AuthMode = "login" | "register" | "forgot";

export function useAuthForm() {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const register = useAuthStore((state) => state.register);
  const { t } = useTranslation();
  const [mode, setMode] = useState<AuthMode>("login");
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

  useEffect(() => {
    if (!error) return;
    dismissToast("network-timeout-toast");
    dismissToast("network-error-toast");
    dismissToast("server-error-500");
    dismissToast("server-error-502");
    dismissToast("server-error-503");
    showToast(error, "error", { id: "auth-error-toast" });
    const timer = window.setTimeout(() => {
      setError("");
      setErrorField(null);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [error]);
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

  const selectMode = (next: AuthMode) => {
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

    if (registerStep === 1) {
      handleStep1Continue();
      return;
    }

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

  return {
    mode,
    resetSentMinutes,
    registerStep,
    setRegisterStep,
    email,
    setEmail,
    username,
    setUsername,
    displayName,
    setDisplayName,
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
    errorField,
    usernameStatus,
    usernameTaken,
    usernameHasError,
    usernameMessageId,
    selectMode,
    submit,
    heading,
    subheading,
  };
}

export type AuthForm = ReturnType<typeof useAuthForm>;

import type { ToastVariant } from "./Toast";

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M20 6L9 17l-5-5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ErrorIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M18 6L6 18M6 6l12 12"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 11v5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="7.8" r="1.3" fill="currentColor" />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg
      className="animate-spin"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      ></circle>
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      ></path>
    </svg>
  );
}

export function renderNotificationIcon(
  variant: ToastVariant,
  customIcon?: React.ReactNode | "checkmark" | "loader" | "info" | "error",
) {
  if (customIcon && typeof customIcon !== "string") {
    return customIcon;
  }
  const resolved = (
    typeof customIcon === "string" ? customIcon : variant
  ).toLowerCase();

  switch (resolved) {
    case "success":
    case "checkmark":
    case "check":
      return <CheckIcon />;
    case "loading":
    case "loader":
    case "spinner":
      return <SpinnerIcon />;
    case "error":
      return <ErrorIcon />;
    case "info":
    default:
      return <InfoIcon />;
  }
}

export function getNotificationIconColor(
  variant: ToastVariant,
  customIcon?: React.ReactNode | "checkmark" | "loader" | "info" | "error",
): string | undefined {
  if (customIcon && typeof customIcon !== "string") {
    return undefined;
  }
  const resolved = (
    typeof customIcon === "string" ? customIcon : variant
  ).toLowerCase();

  switch (resolved) {
    case "success":
    case "checkmark":
    case "check":
      return "var(--accent-brand-text)";
    case "error":
      return "var(--accent-primary)";
    case "loading":
    case "loader":
    case "spinner":
      return "var(--text-secondary)";
    case "info":
    default:
      return undefined;
  }
}

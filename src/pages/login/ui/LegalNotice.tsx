import { useTranslation } from "@/languages";

export function LegalNotice() {
  const { t } = useTranslation();
  return (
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
  );
}

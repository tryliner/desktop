import { useNavigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import WindowControls from "@/features/navigation/ui/WindowControls";
import LoginBrandPanel from "@/features/auth/ui/LoginBrandPanel";
import { ProviderSignInButtons } from "@/features/auth/ui/ProviderSignInButtons";
import { useWindowState } from "@/features/navigation/hooks/useWindowState";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { useAuthForm } from "../model/useAuthForm";
import { AuthCredentialsStep } from "./AuthCredentialsStep";
import { AuthProfileStep } from "./AuthProfileStep";
import { AuthFooter } from "./AuthFooter";
import { LegalNotice } from "./LegalNotice";

export default function LoginPage() {
  const navigate = useNavigate();
  const { isEdgeToEdge } = useWindowState();
  const form = useAuthForm();
  const {
    mode,
    registerStep,
    submitting,
    heading,
    subheading,
    resetSentMinutes,
    selectMode,
    submit,
  } = form;
  const { t } = useTranslation();

  return (
    <main
      className={cn(
        "relative flex h-full w-full overflow-hidden bg-bg-canvas dark:bg-[#050506]",
        isEdgeToEdge
          ? "rounded-none border-0"
          : "rounded-item border border-black/[0.06] dark:border-white/[0.06]",
      )}
    >
      <WindowControls variant="glass" isFullscreen />

      <section className="relative z-10 grid h-full w-full grid-cols-1 md:grid-cols-[1.05fr_1fr]">
        <LoginBrandPanel />

        <div className="flex h-full w-full flex-col justify-between overflow-y-auto px-[28px] py-[28px]">
          <div className="mx-auto my-auto flex w-full max-w-[360px] flex-col py-4">
            <div className="mb-[20px]">
              <h1 className="m-0 text-[24px] font-[650] leading-[1.15] tracking-[-0.03em] text-text-primary">
                {heading}
              </h1>
              <p className="m-0 mt-[6px] text-[13px] leading-[1.45] text-text-tertiary">
                {subheading}
              </p>
            </div>
            <div className="w-full">
              {mode === "login" ||
              (mode === "register" && registerStep === 1) ? (
                <ProviderSignInButtons
                  disabled={submitting}
                  onSignedIn={() => navigate("/", { replace: true })}
                />
              ) : null}
              <form noValidate onSubmit={submit} className="flex flex-col">
                <AnimatePresence initial={false}>
                  {mode !== "register" || registerStep === 1 ? (
                    <AuthCredentialsStep key="step-credentials" form={form} />
                  ) : (
                    <AuthProfileStep key="step-profile" form={form} />
                  )}
                </AnimatePresence>

                <div className="h-[14px]">
                  {mode === "forgot" && resetSentMinutes !== null && (
                    <p role="status" className="sr-only">
                      {subheading}
                    </p>
                  )}
                </div>

                <AuthFooter form={form} />
              </form>
              {mode === "login" ? (
                <p className="mt-[12px] mb-0 text-center text-caption text-text-tertiary">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => selectMode("register")}
                    className="cursor-pointer border-0 bg-transparent p-0 text-caption font-[500] text-text-secondary transition-colors hover:text-text-primary hover:underline underline-offset-2"
                  >
                    {t("login.btn_create_account")}
                  </button>
                </p>
              ) : mode === "register" ? (
                <p className="mt-[12px] mb-0 text-center text-caption text-text-tertiary">
                  {t("login.have_account")}{" "}
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => selectMode("login")}
                    className="cursor-pointer border-0 bg-transparent p-0 text-caption font-[500] text-text-secondary transition-colors hover:text-text-primary hover:underline underline-offset-2"
                  >
                    {t("login.have_account_action")}
                  </button>
                </p>
              ) : null}
            </div>
          </div>

          <LegalNotice />
        </div>
      </section>
    </main>
  );
}

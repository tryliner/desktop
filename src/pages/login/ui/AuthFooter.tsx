import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftLine } from "@mingcute/react";
import Button from "@/shared/ui/Button";
import { useTranslation } from "@/languages";
import type { AuthForm } from "../model/useAuthForm";

export function AuthFooter({ form }: { form: AuthForm }) {
  const {
    mode,
    resetSentMinutes,
    registerStep,
    setRegisterStep,
    submitting,
    setError,
    usernameTaken,
    selectMode,
  } = form;
  const { t } = useTranslation();
  return (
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
              <Button type="submit" disabled={submitting} className="flex-1">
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
  );
}

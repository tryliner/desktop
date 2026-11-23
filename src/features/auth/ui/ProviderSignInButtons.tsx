import { useEffect, useRef, useState } from "react";
import { DiscordFill, GoogleFill } from "@mingcute/react";
import type { ConnectionProvider } from "@/shared/api";
import { dismissToast, showToast } from "@/shared/ui";
import Button from "@/shared/ui/Button";
import { useTranslation } from "@/languages";
import { useProviderSignIn } from "../hooks/useProviderSignIn";
import { LinkAccountDialog } from "./LinkAccountDialog";
import { SignUpEmailDialog } from "./SignUpEmailDialog";

const WAITING_TOAST_ID = "auth-provider-waiting-toast";
const ERROR_TOAST_ID = "auth-error-toast";

const PROVIDERS: {
  id: ConnectionProvider;
  label: string;
  Icon: typeof GoogleFill;
}[] = [
  { id: "google", label: "Google", Icon: GoogleFill },
  { id: "discord", label: "Discord", Icon: DiscordFill },
];

export function ProviderSignInButtons({
  disabled,
  onSignedIn,
}: {
  disabled: boolean;
  onSignedIn: () => void;
}) {
  const { t } = useTranslation();
  const {
    waitingFor,
    link,
    signUp,
    starting,
    error,
    start,
    connect,
    finishSignUp,
    cancel,
  } = useProviderSignIn(onSignedIn);
  const lastProviderRef = useRef<ConnectionProvider | null>(null);
  const tRef = useRef(t);
  tRef.current = t;
  const cancelRef = useRef(cancel);
  cancelRef.current = cancel;
  const [failedProvider, setFailedProvider] =
    useState<ConnectionProvider | null>(null);

  useEffect(() => {
    if (!waitingFor) {
      dismissToast(WAITING_TOAST_ID);
      return;
    }
    const providerLabel =
      PROVIDERS.find((provider) => provider.id === waitingFor)?.label ??
      waitingFor;
    showToast(providerLabel, "loader", {
      id: WAITING_TOAST_ID,
      description: tRef.current("login.providers.waiting"),
      // Toast action buttons also trigger dismiss(), so cancelling in onDismiss covers both button click and swipe-dismiss once.
      action: {
        label: tRef.current("common.cancel"),
        onClick: () => {},
      },
      onDismiss: () => cancelRef.current(),
    });
    return () => {
      dismissToast(WAITING_TOAST_ID);
    };
  }, [waitingFor]);

  useEffect(() => {
    if (!error) return;
    dismissToast("network-timeout-toast");
    dismissToast("network-error-toast");
    dismissToast("server-error-500");
    dismissToast("server-error-502");
    dismissToast("server-error-503");
    showToast(tRef.current(`login.providers.errors.${error}`), "error", {
      id: ERROR_TOAST_ID,
      ...(error === "beta_discord_only"
        ? {
            action: {
              label: "tryliner.fun",
              onClick: () => {
                window.open(
                  "https://tryliner.fun/account",
                  "_blank",
                  "noopener,noreferrer",
                );
              },
            },
          }
        : {}),
    });
    const provider = lastProviderRef.current;
    if (!provider) return;
    setFailedProvider(provider);
    const timer = window.setTimeout(() => {
      setFailedProvider((current) => (current === provider ? null : current));
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [error]);

  const busy =
    disabled ||
    starting !== null ||
    waitingFor !== null ||
    link !== null ||
    signUp !== null;
  const locked =
    disabled || waitingFor !== null || link !== null || signUp !== null;

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-2 gap-[8px]">
        {PROVIDERS.map(({ id, label, Icon }) => (
          <Button
            key={id}
            type="button"
            variant="secondary"
            disabled={locked}
            onClick={() => {
              if (busy) return;
              lastProviderRef.current = id;
              setFailedProvider(null);
              dismissToast(ERROR_TOAST_ID);
              void start(id);
            }}
            className={`h-[38px] w-full gap-[8px] px-[12px] text-[13px] transition-colors duration-300 ${
              failedProvider === id
                ? "!bg-red-500/[0.15] hover:!bg-red-500/[0.2]"
                : ""
            }`}
          >
            {waitingFor === id ? (
              <span className="h-[14px] w-[14px] animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <Icon size={16} />
            )}
            <span>{label}</span>
          </Button>
        ))}
      </div>
      <div className="my-[14px] flex items-center gap-[10px]">
        <span className="h-px flex-1 bg-border-primary" />
        <span className="text-caption text-text-tertiary">
          {t("login.providers.or")}
        </span>
        <span className="h-px flex-1 bg-border-primary" />
      </div>
      {link ? (
        <LinkAccountDialog link={link} onConnect={connect} onClose={cancel} />
      ) : null}
      {signUp ? (
        <SignUpEmailDialog
          signUp={signUp}
          onSubmit={finishSignUp}
          onClose={cancel}
        />
      ) : null}
    </div>
  );
}

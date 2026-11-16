import { DiscordFill, GoogleFill } from "@mingcute/react";
import type { ConnectionProvider } from "@/shared/api";
import Button from "@/shared/ui/Button";
import { useTranslation } from "@/languages";
import { useProviderSignIn } from "../hooks/useProviderSignIn";
import { LinkAccountDialog } from "./LinkAccountDialog";
import { SignUpEmailDialog } from "./SignUpEmailDialog";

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
  const busy =
    disabled ||
    starting !== null ||
    waitingFor !== null ||
    link !== null ||
    signUp !== null;

  return (
    <div className="mt-[18px] flex flex-col gap-[10px]">
      <span className="text-center text-caption text-text-tertiary">
        {t("login.providers.or")}
      </span>
      {PROVIDERS.map(({ id, label, Icon }) => (
        <Button
          key={id}
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => void start(id)}
          className="w-full"
        >
          {starting === id || waitingFor === id ? (
            <span className="h-[14px] w-[14px] animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Icon size={17} />
          )}
          <span>{t("login.providers.continue_with", { provider: label })}</span>
        </Button>
      ))}
      {waitingFor ? (
        <p className="m-0 text-center text-caption leading-[1.4] text-text-tertiary">
          {t("login.providers.waiting")}{" "}
          <button
            type="button"
            onClick={cancel}
            className="cursor-pointer border-0 bg-transparent p-0 text-caption font-[500] text-text-secondary underline underline-offset-2 hover:text-text-primary"
          >
            {t("common.cancel")}
          </button>
        </p>
      ) : error ? (
        <p
          role="alert"
          className="m-0 text-center text-caption font-[500] leading-[1.4] text-accent-primary"
        >
          {t(`login.providers.errors.${error}`)}
        </p>
      ) : null}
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

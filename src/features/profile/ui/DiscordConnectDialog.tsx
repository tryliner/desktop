import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/languages";
import { api, ApiError, resolveApiErrorMessage } from "@/shared/api";
import type { DiscordConnection, ProfileBadge } from "@/shared/contracts";
import { DialogActions, DialogButton, DialogHeader } from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";
import { ProfileBadges } from "./ProfileBadges";

const POLL_MS = 2_000;
const WAIT_LIMIT_MS = 10 * 60_000;

type Step = "consent" | "waiting" | "connected";

interface DiscordConnectDialogProps {
  open: boolean;
  connected: DiscordConnection | null;
  badges: ProfileBadge[];
  onClose: () => void;
  onChanged: () => void;
}

export function DiscordConnectDialog({
  open,
  connected,
  badges,
  onClose,
  onChanged,
}: DiscordConnectDialogProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>(connected ? "connected" : "consent");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const waitStarted = useRef(0);

  useEffect(() => {
    if (open) {
      setStep(connected ? "connected" : "consent");
      setError(null);
    }
  }, [open, connected]);

  useEffect(() => {
    if (step !== "waiting") return;
    const timer = window.setInterval(() => {
      if (Date.now() - waitStarted.current > WAIT_LIMIT_MS) {
        setStep("consent");
        setError(t("profile.discord_timeout"));
        return;
      }
      void api
        .getMyProfile()
        .then((mine) => {
          if (!mine.identity.discord) return;
          setStep("connected");
          onChanged();
        })
        .catch(() => undefined);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [step, onChanged, t]);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const { authorizeUrl } = await api.connectDiscord();
      waitStarted.current = Date.now();
      window.open(authorizeUrl, "_blank", "noopener,noreferrer");
      setStep("waiting");
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === "DISCORD_NOT_CONFIGURED"
          ? t("profile.discord_not_configured")
          : resolveApiErrorMessage(err, t, "profile.discord_failed"),
      );
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setBusy(true);
    try {
      await api.disconnectDiscord();
      onChanged();
      onClose();
    } catch (err) {
      setError(resolveApiErrorMessage(err, t, "profile.discord_failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? undefined : onClose())}
      maxWidth={440}
      zIndex={320}
    >
      <div className="flex flex-col gap-5 px-5 pb-5">
        {step === "consent" ? (
          <DialogHeader
            title={t("profile.discord_connect_title")}
            description={t("profile.discord_connect_description")}
          />
        ) : null}
        {step === "waiting" ? (
          <div className="flex items-center gap-3">
            <span className="size-5 shrink-0 animate-spin rounded-full border-2 border-fill-strong border-t-text-primary" />
            <DialogHeader
              title={t("profile.discord_waiting_title")}
              description={t("profile.discord_waiting_description")}
            />
          </div>
        ) : null}
        {step === "connected" && connected ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              {connected.avatarUrl ? (
                <img
                  src={connected.avatarUrl}
                  alt=""
                  className="size-11 shrink-0 rounded-full object-cover"
                />
              ) : null}
              <DialogHeader
                title={connected.displayName ?? connected.username}
                description={`@${connected.username}`}
              />
            </div>
            <p className="m-0 text-body leading-[1.45] text-text-tertiary">
              {badges.length > 0
                ? t("profile.discord_badges")
                : t("profile.discord_no_badges")}
            </p>
            {badges.length > 0 ? (
              <ProfileBadges badges={badges} labeled />
            ) : null}
          </div>
        ) : null}
        {error ? (
          <p className="m-0 text-body text-accent-secondary">{error}</p>
        ) : null}
        <DialogActions>
          {step === "consent" ? (
            <>
              <DialogButton variant="primary" loading={busy} onClick={start}>
                {t("profile.discord_open")}
              </DialogButton>
              <DialogButton variant="secondary" onClick={onClose}>
                {t("common.cancel")}
              </DialogButton>
            </>
          ) : null}
          {step === "waiting" ? (
            <DialogButton
              variant="secondary"
              onClick={() => setStep("consent")}
            >
              {t("common.cancel")}
            </DialogButton>
          ) : null}
          {step === "connected" ? (
            <>
              <DialogButton variant="primary" onClick={onClose}>
                {t("profile.discord_done")}
              </DialogButton>
              <DialogButton
                variant="secondary"
                loading={busy}
                onClick={disconnect}
              >
                {t("profile.discord_disconnect")}
              </DialogButton>
            </>
          ) : null}
        </DialogActions>
      </div>
    </Dialog>
  );
}

import { useState } from "react";
import { DiscordFill, InformationLine, TelegramFill } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { DialogActions, DialogButton } from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";
import { cn } from "@/shared/lib";
import { useConnectionStatusStore } from "@/shared/connectivity/store/connectionStatusStore";
import { retryConnection } from "@/shared/connectivity/engine/connectionController";
import {
  isBlockIssue,
  isOurSideIssue,
  type ConnectionIssue,
} from "@/shared/connectivity/lib/classify";

const font = { fontFamily: "var(--font-sf)" } as const;
const DISCORD_URL = "https://discord.gg/liner";
const TELEGRAM_URL = "https://t.me/liner_app";

const openExternal = (url: string) =>
  window.open(url, "_blank", "noopener,noreferrer");

const COPY: Record<ConnectionIssue, { title: string; desc: string }> = {
  isp_blocked_all: {
    title: "connectivity.issue_isp_blocked_all_title",
    desc: "connectivity.issue_isp_blocked_all_desc",
  },
  youtube_blocked: {
    title: "connectivity.issue_youtube_blocked_title",
    desc: "connectivity.issue_youtube_blocked_desc",
  },
  youtube_refused: {
    title: "offline.issue_youtube_refused_title",
    desc: "offline.issue_youtube_refused_desc",
  },
  api_degraded: {
    title: "connectivity.issue_api_degraded_title",
    desc: "connectivity.issue_api_degraded_desc",
  },
  api_outage: {
    title: "connectivity.issue_api_outage_title",
    desc: "connectivity.issue_api_outage_desc",
  },
  offline: {
    title: "offline.issue_offline_title",
    desc: "connectivity.issue_offline_desc",
  },
};

export default function ConnectionIssueModal() {
  const { t, locale } = useTranslation();
  const activeIssue = useConnectionStatusStore((state) => state.activeIssue);
  const modalOpen = useConnectionStatusStore((state) => state.modalOpen);
  const youtubeReachable = useConnectionStatusStore(
    (state) => state.youtubeReachable,
  );
  const remoteMessage = useConnectionStatusStore(
    (state) => state.remoteMessage,
  );
  const closeModal = useConnectionStatusStore((state) => state.closeModal);
  const [retrying, setRetrying] = useState(false);
  const [shown, setShown] = useState<ConnectionIssue>("offline");

  if (activeIssue && activeIssue !== shown) setShown(activeIssue);
  const current = activeIssue ?? shown;
  const copy = COPY[current];

  const langPrefix = locale.split("-")[0]?.toLowerCase() ?? "en";
  const customNote =
    isOurSideIssue(current) && remoteMessage
      ? (remoteMessage[langPrefix] ?? remoteMessage.en ?? null)
      : null;

  const showLocalPlaybackHint = current === "api_outage" && youtubeReachable;

  const retry = async () => {
    setRetrying(true);
    try {
      await retryConnection();
    } finally {
      setRetrying(false);
    }
  };

  const blocked = isBlockIssue(current);
  const notes = [
    customNote,
    showLocalPlaybackHint ? t("connectivity.outage_local_playback_hint") : null,
  ].filter((note): note is string => Boolean(note));

  return (
    <Dialog
      open={modalOpen && activeIssue !== null}
      onOpenChange={(next) => (next ? undefined : closeModal())}
      maxWidth={480}
      zIndex={260}
    >
      <div
        className="flex flex-col px-[20px] pb-[20px]"
        role="alertdialog"
        style={font}
      >
        <div className="flex min-w-0 flex-col gap-[6px]">
          <h2 className="m-0 text-[17px] font-[600] leading-[1.25] tracking-[-0.01em] text-text-primary">
            {t(copy.title)}
          </h2>
          <p className="m-0 text-body leading-[1.45] text-text-tertiary">
            {t(copy.desc)}
          </p>
        </div>

        {notes.length > 0 ? (
          <div className="mt-[14px] flex flex-col gap-[6px]">
            {notes.map((note) => (
              <p
                key={note}
                className="m-0 flex items-start gap-[8px] rounded-[12px] bg-black/[0.04] px-[12px] py-[10px] text-[12.5px] leading-[1.45] text-text-secondary dark:bg-white/[0.05]"
              >
                <InformationLine
                  size={14}
                  className="mt-[2px] shrink-0 text-text-tertiary"
                />
                <span className="min-w-0">{note}</span>
              </p>
            ))}
          </div>
        ) : null}

        {/* our side: where the news about it goes out, as small links rather than more buttons */}
        {isOurSideIssue(current) ? (
          <div className="mt-[12px] flex flex-wrap gap-[6px]">
            <NewsLink
              Icon={TelegramFill}
              label={t("connectivity.news_telegram")}
              url={TELEGRAM_URL}
            />
            <NewsLink
              Icon={DiscordFill}
              label={t("connectivity.news_discord")}
              url={DISCORD_URL}
            />
          </div>
        ) : null}

        <DialogActions className="mt-[20px] !flex-nowrap">
          {blocked ? (
            <DialogButton
              variant="primary"
              className={PRIMARY_CLASS}
              onClick={() => openExternal(DISCORD_URL)}
            >
              <DiscordFill size={15} className="shrink-0" />
              {t("connectivity.open_discord_ticket")}
            </DialogButton>
          ) : null}
          <DialogButton
            variant={blocked ? "secondary" : "primary"}
            className={blocked ? BUTTON_CLASS : PRIMARY_CLASS}
            loading={retrying}
            onClick={() => void retry()}
          >
            {t("offline.try_again")}
          </DialogButton>
          <DialogButton
            className={cn(
              BUTTON_CLASS,
              blocked && "!bg-fill-subtle !text-text-secondary",
            )}
            onClick={closeModal}
          >
            {t("connectivity.dismiss")}
          </DialogButton>
        </DialogActions>
      </div>
    </Dialog>
  );
}

// the row of the sign-out and other alert dialogs: buttons share one line
const BUTTON_CLASS = "!min-w-0 !flex-auto !px-[10px]";
const PRIMARY_CLASS = cn(
  BUTTON_CLASS,
  "dark:!bg-white dark:!text-black dark:hover:!bg-white/90",
);

function NewsLink({
  Icon,
  label,
  url,
}: {
  Icon: typeof TelegramFill;
  label: string;
  url: string;
}) {
  return (
    <button
      type="button"
      onClick={() => openExternal(url)}
      className="inline-flex h-[30px] cursor-pointer items-center gap-[6px] rounded-full border-0 bg-fill px-[12px] text-[12.5px] font-[500] leading-none text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary"
    >
      <Icon size={14} className="shrink-0" />
      <span>{label}</span>
    </button>
  );
}

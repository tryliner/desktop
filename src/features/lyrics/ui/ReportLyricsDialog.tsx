import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { api, ApiError } from "@/shared/api";
import type { LyricsReportReason } from "@/shared/contracts/api.generated";
import {
  DialogActions,
  DialogButton,
  DialogHeader,
  TextInput,
  useToast,
} from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { useLyricsStore } from "@/shared/lyrics/store/lyricsStore";

const REASONS: LyricsReportReason[] = [
  "wrong_song",
  "wrong_words",
  "out_of_sync",
];

const NOTE_MAX_LENGTH = 300;

export interface ReportedTrack {
  id: string;
  title: string;
  artist: string;
  durationMs?: number;
}

interface ReportLyricsDialogProps {
  track: ReportedTrack | null;
  open: boolean;
  onClose: () => void;
}

export function ReportLyricsDialog({
  track,
  open,
  onClose,
}: ReportLyricsDialogProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [reasons, setReasons] = useState<LyricsReportReason[]>([]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReasons([]);
    setNote("");
  }, [open, track?.id]);

  const hintReason = reasons[reasons.length - 1];

  const toggle = (reason: LyricsReportReason) =>
    setReasons((current) =>
      current.includes(reason)
        ? current.filter((item) => item !== reason)
        : [...current, reason],
    );

  const send = async () => {
    if (!track || reasons.length === 0) return;
    const { activeProvider, availableProviders, offsetMs } =
      useLyricsStore.getState();
    const shown = availableProviders.find(
      (option) => option.provider === activeProvider,
    );
    setSending(true);
    try {
      await api.reportLyrics(track, {
        reasons,
        note: note.trim() || undefined,
        provider: shown?.provider ?? activeProvider ?? undefined,
        syncLevel: shown?.syncLevel,
        offsetMs: offsetMs || undefined,
      });
      toast(t("player.report_lyrics.sent"), "success");
      onClose();
    } catch (err) {
      const limited = err instanceof ApiError && err.status === 429;
      toast(
        t(
          limited ? "player.report_lyrics.limit" : "player.report_lyrics.error",
        ),
        "error",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next && !sending ? onClose() : undefined)}
      maxWidth={400}
    >
      <form
        className="flex flex-col px-[20px] pb-[20px]"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <DialogHeader
          className="mb-[18px]"
          title={t("player.report_lyrics.title")}
          description={track ? `${track.title} · ${track.artist}` : undefined}
        />
        <div className="flex flex-wrap gap-[6px]">
          {REASONS.map((reason) => {
            const checked = reasons.includes(reason);
            return (
              <button
                key={reason}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggle(reason)}
                className={cn(
                  "inline-flex h-[34px] cursor-pointer items-center rounded-[9px] border-none px-[13px] text-label font-[500] leading-none outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-text-primary/40",
                  checked
                    ? "bg-text-primary text-bg-primary"
                    : "bg-fill text-text-primary hover:bg-fill-hover",
                )}
              >
                {t(`player.report_lyrics.${reason}`)}
              </button>
            );
          })}
        </div>
        <AnimatePresence initial={false}>
          {hintReason && (
            <motion.div
              key="hint"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <p
                key={hintReason}
                className="m-0 pt-[10px] text-caption leading-[1.4] text-text-tertiary"
              >
                {t(`player.report_lyrics.${hintReason}_hint`)}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
        <TextInput
          className="mt-[14px]"
          size="sm"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={NOTE_MAX_LENGTH}
          placeholder={t("player.report_lyrics.note")}
          aria-label={t("player.report_lyrics.note")}
        />
        <DialogActions className="mt-[18px] !flex-nowrap">
          <DialogButton
            type="submit"
            variant="primary"
            loading={sending}
            disabled={reasons.length === 0}
          >
            {t("player.report_lyrics.send")}
          </DialogButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

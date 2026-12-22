import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "@/languages";
import { useConnectionStatusStore } from "@/features/connectivity";
import { resolveApiErrorMessage } from "@/shared/api";
import {
  Dialog,
  DialogActions,
  DialogButton,
  DialogHeader,
  TextInput,
  useToast,
} from "@/shared/ui";
import { notifyLibraryChanged } from "../../hooks/usePlaylists";
import type { QueuePlaylistSave } from "../../services/saveQueuePlaylist";
import { useModalStore } from "../../store/modalStore";

export default function SaveQueuePlaylistModal() {
  const queue = useModalStore((state) => state.queuePlaylist);
  return queue ? <QueueForm queue={queue} /> : null;
}

function QueueForm({ queue }: { queue: QueuePlaylistSave }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const offline = useConnectionStatusStore(
    (state) => state.activeIssue === "offline",
  );
  const close = useModalStore((state) => state.closeQueuePlaylist);
  const canSave = Boolean(title.trim() && queue.tracks.length > 0 && !offline);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || !canSave) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await queue.save(title);
      const skipped = queue.tracks.length - queue.saved;
      toast(
        t(skipped ? "queue_playlist.partial" : "queue_playlist.success", {
          title: title.trim(),
          count: queue.saved,
          total: queue.tracks.length,
        }),
        "checkmark",
      );
      close();
    } catch (reason) {
      setError(resolveApiErrorMessage(reason, t, "queue_playlist.failed"));
    } finally {
      if (queue.playlistId) notifyLibraryChanged();
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !lock.current) close();
      }}
      maxWidth={420}
    >
      <form onSubmit={submit} className="flex flex-col gap-4 px-5 pb-5">
        <DialogHeader
          title={t("queue_playlist.title")}
          description={
            queue.tracks.length
              ? t("queue_playlist.description", {
                  count: queue.tracks.length,
                })
              : t("queue_playlist.local_only")
          }
        />
        {queue.tracks.length > 0 && queue.localCount > 0 && (
          <p className="m-0 text-body text-text-secondary">
            {t("queue_playlist.local", { count: queue.localCount })}
          </p>
        )}
        <TextInput
          autoFocus
          required
          aria-label={t("common.playlist_name")}
          placeholder={t("common.playlist_name")}
          maxLength={20}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            if (error) setError("");
          }}
          disabled={busy || !queue.tracks.length || Boolean(queue.playlistId)}
        />
        {(offline || error) && (
          <p role="alert" className="m-0 text-body text-text-secondary">
            {offline ? t("queue_playlist.offline") : error}
            {!offline &&
              error &&
              queue.playlistId &&
              " " + t("queue_playlist.resume")}
          </p>
        )}
        <DialogActions>
          <DialogButton type="button" disabled={busy} onClick={close}>
            {t("common.cancel")}
          </DialogButton>
          <DialogButton
            type="submit"
            variant="primary"
            loading={busy}
            disabled={!canSave}
          >
            {t(queue.playlistId ? "offline.try_again" : "common.create")}
          </DialogButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

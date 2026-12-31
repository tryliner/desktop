import { useCallback, useRef } from "react";
import { useSharesStore } from "@/features/share";
import { useTranslation } from "@/languages";
import { api, toClientTrack } from "@/shared/api";
import type { Share } from "@/shared/contracts";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { showToast } from "@/shared/ui";
import { requestOpenShared } from "@/shared/utils/openShared";

export function useShareActions() {
  const { t } = useTranslation();
  const pending = useRef(new Set<string>());

  const open = useCallback((share: Share) => {
    requestOpenShared({ type: share.kind, id: share.itemId });
    void useSharesStore.getState().close(share.id);
  }, []);

  const enqueue = useCallback(
    async (share: Share) => {
      if (pending.current.has(share.id)) return;
      pending.current.add(share.id);
      try {
        const track = toClientTrack(await api.getTrack(share.itemId));
        playerEngine.addToQueue(track);
        showToast(t("collection.added_to_queue"), "checkmark");
        void useSharesStore.getState().close(share.id);
      } catch {
        showToast(t("share.queue_failed"), "error");
      } finally {
        pending.current.delete(share.id);
      }
    },
    [t],
  );

  return { open, enqueue };
}

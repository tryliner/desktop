import { useEffect, useRef } from "react";
import { personName } from "@/features/friends";
import { useTranslation } from "@/languages";
import { TOAST_PERSISTENT, UserAvatar, useToast } from "@/shared/ui";
import { requestOpenProfile } from "@/shared/utils/openProfile";
import { requestOpenShared } from "@/shared/utils/openShared";
import { useSharesStore } from "../store/sharesStore";

const toastId = (id: string) => `share:${id}`;

export function ShareToastBridge() {
  const { t } = useTranslation();
  const { toast, dismiss } = useToast();
  const items = useSharesStore((state) => state.items);
  const shown = useRef(new Set<string>());

  useEffect(() => {
    const { close } = useSharesStore.getState();
    const current = new Set(items.map((item) => item.id));
    for (const id of shown.current) {
      if (current.has(id)) continue;
      dismiss(toastId(id));
      shown.current.delete(id);
    }

    for (const share of [...items].reverse()) {
      const { actor } = share;
      const profileRef = actor.username || actor.id;
      const name = share.subtitle
        ? `${share.title} — ${share.subtitle}`
        : share.title;

      toast(personName(actor) || t("notifications.someone"), {
        id: toastId(share.id),
        duration: TOAST_PERSISTENT,
        icon: <UserAvatar user={actor} size={20} className="border-0" />,
        description: `${t(`share.kind_${share.kind}`)}: ${name}`,
        onClick: () => requestOpenProfile(profileRef),
        action: {
          label: t("share.open"),
          onClick: () =>
            requestOpenShared({ type: share.kind, id: share.itemId }),
        },
        onDismiss: () => void close(share.id),
      });
      shown.current.add(share.id);
    }
  }, [items, t, toast, dismiss]);

  return null;
}

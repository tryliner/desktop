import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { NotificationFill, NotificationLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { requestOpenProfile } from "@/shared/utils/openProfile";
import { useFriendsStore } from "@/features/friends";
import { useNotificationsStore } from "../store/notificationsStore";
import { NotificationRow } from "./NotificationRows";

const PANEL_WIDTH = 380;
const EDGE = 8;

/**
 * The bell in the header, right before the window controls: a dot with the unread count, and the
 * list of notifications under it. Opening the list reads them (they keep a dot until it closes).
 */
export function NotificationsBell() {
  const { t } = useTranslation();
  const items = useNotificationsStore((state) => state.items);
  const unreadCount = useNotificationsStore((state) => state.unreadCount);
  const status = useNotificationsStore((state) => state.status);
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [left, setLeft] = useState(EDGE);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const toggle = useCallback(() => {
    if (open) {
      setOpen(false);
      return;
    }
    const state = useNotificationsStore.getState();
    setFresh(new Set(state.items.filter((i) => !i.readAt).map((i) => i.id)));
    setOpen(true);
    void state.load().then(() => {
      const next = useNotificationsStore.getState();
      setFresh(
        (current) =>
          new Set([
            ...current,
            ...next.items.filter((i) => !i.readAt).map((i) => i.id),
          ]),
      );
      void next.markAllRead();
    });
    // the answers of the friends list decide which requests are still open
    void useFriendsStore.getState().load();
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const wanted = rect.right - PANEL_WIDTH;
    setLeft(
      Math.max(EDGE, Math.min(wanted, window.innerWidth - PANEL_WIDTH - EDGE)),
    );
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        panelRef.current?.contains(target) ||
        buttonRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openProfile = useCallback((username: string) => {
    setOpen(false);
    requestOpenProfile(username);
  }, []);
  const dismiss = useNotificationsStore((state) => state.dismiss);
  const top = (buttonRef.current?.getBoundingClientRect().bottom ?? 28) + 4;

  return (
    <div data-no-window-drag data-no-tooltip="true" className="flex shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label={t("notifications.title")}
        aria-expanded={open}
        className={cn(
          "relative flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-text-primary transition-[background-color,opacity] duration-150 hover:bg-fill-hover active:scale-95",
          open ? "bg-fill-hover opacity-100" : "opacity-70 hover:opacity-100",
        )}
      >
        {unreadCount > 0 ? (
          <NotificationFill size={17} />
        ) : (
          <NotificationLine size={17} />
        )}
        {unreadCount > 0 ? (
          <span
            data-testid="notifications-unread"
            className="absolute -top-px -right-px flex h-[14px] min-w-[14px] items-center justify-center rounded-full bg-accent px-[3px] text-[9px] leading-none font-[700] text-white tabular-nums"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>
      {typeof document !== "undefined"
        ? createPortal(
            <AnimatePresence>
              {open ? (
                <motion.div
                  key="notifications-panel"
                  ref={panelRef}
                  initial={{ opacity: 0, scale: 0.97, y: -3 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: -3 }}
                  transition={{ duration: 0.12, ease: "easeOut" }}
                  style={{ left, top, width: PANEL_WIDTH }}
                  className="fixed z-[99999] origin-top-right rounded-panel bg-bg-panel/90 p-2 backdrop-blur-2xl"
                >
                  <div className="flex items-center justify-between px-2 pt-1 pb-2">
                    <span className="text-title font-[600] text-text-primary">
                      {t("notifications.title")}
                    </span>
                  </div>
                  <PanelBody
                    status={status}
                    empty={items.length === 0}
                    items={items}
                    fresh={fresh}
                    onOpenProfile={openProfile}
                    onDismiss={(id) => void dismiss(id)}
                    onRetry={() => void useNotificationsStore.getState().load()}
                  />
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </div>
  );
}

interface PanelBodyProps {
  status: "idle" | "loading" | "ready" | "failed";
  empty: boolean;
  items: ReturnType<typeof useNotificationsStore.getState>["items"];
  fresh: Set<string>;
  onOpenProfile: (username: string) => void;
  onDismiss: (id: string) => void;
  onRetry: () => void;
}

function PanelBody({
  status,
  empty,
  items,
  fresh,
  onOpenProfile,
  onDismiss,
  onRetry,
}: PanelBodyProps) {
  const { t } = useTranslation();
  if (empty && (status === "loading" || status === "idle")) {
    return (
      <div className="px-2 pb-3 text-body font-[500] text-text-tertiary">
        {t("notifications.loading")}
      </div>
    );
  }
  if (empty && status === "failed") {
    return (
      <div className="flex flex-col items-start gap-2 px-2 pb-3">
        <span className="text-body font-[500] text-text-tertiary">
          {t("friends.load_failed")}
        </span>
        <button
          type="button"
          onClick={onRetry}
          className="h-8 cursor-pointer rounded-full border-0 bg-fill px-3 text-label font-[600] text-text-primary hover:bg-fill-strong"
        >
          {t("friends.retry")}
        </button>
      </div>
    );
  }
  if (empty) {
    return (
      <div className="flex flex-col gap-0.5 px-2 pt-1 pb-4">
        <span className="text-title font-[600] text-text-primary">
          {t("notifications.empty_title")}
        </span>
        <span className="text-body font-[500] text-text-tertiary">
          {t("notifications.empty_text")}
        </span>
      </div>
    );
  }
  return (
    <div className="-mx-1 flex max-h-[420px] flex-col gap-0.5 overflow-y-auto overscroll-contain px-1">
      <AnimatePresence initial={false}>
        {items.map((notification) => (
          <NotificationRow
            key={notification.id}
            notification={notification}
            fresh={fresh.has(notification.id)}
            onOpenProfile={onOpenProfile}
            onDismiss={onDismiss}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

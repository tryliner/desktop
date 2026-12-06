import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import Dialog from "@/shared/ui/Dialog";
import { PANEL_GLASS_CLASS } from "@/shared/ui/Panel";
import { cn } from "@/shared/lib";
import type { LinkHandler } from "../lib/markdown";
import type {
  Announcement,
  AnnouncementButton,
  AnnouncementSize,
} from "../types";
import AnnouncementContent from "./AnnouncementContent";

const MODAL_WIDTH: Record<AnnouncementSize, number> = {
  sm: 360,
  md: 440,
  lg: 560,
};

const CARD_WIDTH: Record<AnnouncementSize, number> = {
  sm: 280,
  md: 320,
  lg: 380,
};

interface Props {
  announcement: Announcement;
  open: boolean;
  onClose: () => void;
  onLink: LinkHandler;
  onButton: (button: AnnouncementButton) => void;
}

export default function AnnouncementSurface({
  announcement,
  open,
  onClose,
  onLink,
  onButton,
}: Props) {
  const content = (
    <AnnouncementContent
      announcement={announcement}
      compact={announcement.kind === "card"}
      onClose={onClose}
      onLink={onLink}
      onButton={onButton}
    />
  );

  if (announcement.kind === "modal") {
    return (
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        maxWidth={MODAL_WIDTH[announcement.size]}
        className="p-0"
      >
        {content}
      </Dialog>
    );
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.aside
          key="announcement-card"
          aria-live="polite"
          data-no-window-drag
          initial={{ opacity: 0, x: 24, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 24, scale: 0.98 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
          className={cn(
            PANEL_GLASS_CLASS,
            "fixed bottom-[88px] right-[16px] z-[150] flex max-h-[calc(100vh-140px)] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[16px] shadow-[0_20px_60px_rgba(0,0,0,0.35)]",
          )}
          style={{ width: CARD_WIDTH[announcement.size] }}
        >
          {content}
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body,
  );
}

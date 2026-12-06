import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useModalStore } from "@/features/library";
import { usePlayerStore } from "@/features/player";
import { isSafeLink } from "../lib/markdown";
import {
  emitAnnouncementEvent,
  useAnnouncementStore,
} from "../store/announcementStore";
import type { AnnouncementButton } from "../types";
import AnnouncementSurface from "./AnnouncementSurface";

function usePreviewBridge() {
  useEffect(() => {
    if (!import.meta.env.DEV || import.meta.env.MODE === "test") return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    void import("../dev/previewBridge").then(({ startPreviewBridge }) => {
      if (!cancelled) stop = startPreviewBridge();
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);
}

export default function AnnouncementHost() {
  const navigate = useNavigate();
  const announcement = useAnnouncementStore((state) => state.announcement);
  const open = useAnnouncementStore((state) => state.open);
  const dismiss = useAnnouncementStore((state) => state.dismiss);
  const fullscreen = usePlayerStore((state) => state.fullscreen);
  const openSettings = useModalStore((state) => state.openSettings);
  const visible = open && !fullscreen;
  const id = announcement?.id;

  usePreviewBridge();

  useEffect(() => {
    if (visible && id) emitAnnouncementEvent({ type: "shown", id });
  }, [visible, id]);

  if (!announcement) return null;

  const report = (label: string, target: string) =>
    emitAnnouncementEvent({
      type: "action",
      id: announcement.id,
      label,
      target,
    });

  const openLink = (url: string, label = url) => {
    if (!isSafeLink(url)) return;
    report(label, url);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const runButton = (button: AnnouncementButton) => {
    if (button.action === "link") {
      openLink(button.target, button.label);
    } else {
      report(button.label, button.target || button.action);
    }
    dismiss();
    if (button.action === "page" && button.target.startsWith("/")) {
      navigate(button.target);
    }
    if (button.action === "settings") openSettings();
  };

  return (
    <AnnouncementSurface
      announcement={announcement}
      open={visible}
      onClose={dismiss}
      onLink={(url) => openLink(url)}
      onButton={runButton}
    />
  );
}

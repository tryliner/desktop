import { create } from "zustand";
import type { Announcement } from "../types";

export type AnnouncementEvent =
  | { type: "shown"; id: string }
  | { type: "dismissed"; id: string }
  | { type: "action"; id: string; label: string; target: string };

type Listener = (event: AnnouncementEvent) => void;

const listeners = new Set<Listener>();

export function onAnnouncementEvent(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitAnnouncementEvent(event: AnnouncementEvent): void {
  listeners.forEach((listener) => listener(event));
}

interface AnnouncementState {
  announcement: Announcement | null;
  open: boolean;
  show: (announcement: Announcement) => void;
  hide: () => void;
  dismiss: () => void;
}

export const useAnnouncementStore = create<AnnouncementState>((set, get) => ({
  announcement: null,
  open: false,
  show: (announcement) => set({ announcement, open: true }),
  hide: () => set({ open: false }),
  dismiss: () => {
    const { announcement, open } = get();
    if (!announcement || !open) return;
    set({ open: false });
    emitAnnouncementEvent({ type: "dismissed", id: announcement.id });
  },
}));

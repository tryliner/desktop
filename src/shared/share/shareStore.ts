import { create } from "zustand";
import type { SharedItem } from "@/shared/api/endpoints/shares";

const MAX_TEXT = 300;
const MAX_ARTWORK_URL = 500;

interface ShareState {
  open: boolean;
  item: SharedItem | null;
  isPrivate: boolean;
  session: number;
  close: () => void;
}

export const useShareStore = create<ShareState>()((set) => ({
  open: false,
  item: null,
  isPrivate: false,
  session: 0,
  close: () => set({ open: false }),
}));

function sendable(item: SharedItem): SharedItem {
  const artwork = item.artworkUrl;
  return {
    kind: item.kind,
    itemId: item.itemId,
    title: item.title.slice(0, MAX_TEXT) || item.itemId,
    subtitle: item.subtitle?.slice(0, MAX_TEXT) || undefined,
    artworkUrl:
      artwork?.startsWith("https://") && artwork.length <= MAX_ARTWORK_URL
        ? artwork
        : undefined,
  };
}

export function openShare(
  item: SharedItem,
  { isPrivate = false }: { isPrivate?: boolean } = {},
): void {
  useShareStore.setState((state) => ({
    open: true,
    item: sendable(item),
    isPrivate,
    session: state.session + 1,
  }));
}

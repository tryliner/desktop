import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DragEvent } from "react";
import type { LibraryItemViewModel } from "../types";

export const PLAYLIST_DRAG_MIME = "application/x-liner-playlist-id";

export type PlaylistDropEdge = "before" | "after";

export function isDraggablePlaylist(item: LibraryItemViewModel): boolean {
  return item.kind === "playlist" && Boolean(item.isOwned);
}

export interface PlaylistDragHandlers {
  draggable: boolean;
  isDragging: boolean;
  dropEdge: PlaylistDropEdge | null;
  onDragStart?: (event: DragEvent<HTMLElement>) => void;
  onDragOver?: (event: DragEvent<HTMLElement>) => void;
  onDragLeave?: (event: DragEvent<HTMLElement>) => void;
  onDrop?: (event: DragEvent<HTMLElement>) => void;
  onDragEnd?: () => void;
}

export function usePlaylistDragReorder(
  items: LibraryItemViewModel[],
  enabled: boolean,
  onReorder?: (fromId: string, toId: string) => void,
) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const draggedIdRef = useRef<string | null>(null);

  const ownedIndexById = useMemo(() => {
    const map = new Map<string, number>();
    let index = 0;
    for (const item of items) {
      if (isDraggablePlaylist(item)) {
        map.set(item.id, index);
        index += 1;
      }
    }
    return map;
  }, [items]);

  const clearDrag = useCallback(() => {
    draggedIdRef.current = null;
    setDraggedId(null);
    setOverId(null);
  }, []);

  useEffect(() => {
    if (!enabled) {
      clearDrag();
    }
  }, [enabled, clearDrag]);

  const getHandlers = useCallback(
    (item: LibraryItemViewModel): PlaylistDragHandlers => {
      const canDrag =
        enabled &&
        Boolean(onReorder) &&
        isDraggablePlaylist(item) &&
        ownedIndexById.size > 1;

      if (!canDrag) {
        return {
          draggable: false,
          isDragging: false,
          dropEdge: null,
        };
      }

      const isDragging = draggedId === item.id;
      let dropEdge: PlaylistDropEdge | null = null;
      if (draggedId && overId === item.id && draggedId !== item.id) {
        const fromIndex = ownedIndexById.get(draggedId);
        const toIndex = ownedIndexById.get(item.id);
        if (fromIndex !== undefined && toIndex !== undefined) {
          dropEdge = fromIndex < toIndex ? "after" : "before";
        }
      }

      return {
        draggable: true,
        isDragging,
        dropEdge,
        onDragStart: (event) => {
          const target = event.target as HTMLElement | null;
          if (target?.closest("button")) {
            event.preventDefault();
            return;
          }
          draggedIdRef.current = item.id;
          setDraggedId(item.id);
          setOverId(null);
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData(PLAYLIST_DRAG_MIME, item.id);
          }
        },
        onDragOver: (event) => {
          const activeId =
            draggedIdRef.current ||
            event.dataTransfer?.getData(PLAYLIST_DRAG_MIME) ||
            null;
          if (!activeId) return;
          event.preventDefault();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = "move";
          }
          if (activeId === item.id) {
            setOverId((prev) => (prev === null ? prev : null));
            return;
          }
          setOverId((prev) => (prev === item.id ? prev : item.id));
        },
        onDragLeave: (event) => {
          if (
            event.relatedTarget &&
            event.currentTarget.contains(event.relatedTarget as Node)
          ) {
            return;
          }
          setOverId((prev) => (prev === item.id ? null : prev));
        },
        onDrop: (event) => {
          const fromId =
            draggedIdRef.current ||
            event.dataTransfer?.getData(PLAYLIST_DRAG_MIME) ||
            null;
          if (!fromId) return;
          event.preventDefault();
          event.stopPropagation();
          if (fromId !== item.id) {
            onReorder?.(fromId, item.id);
          }
          clearDrag();
        },
        onDragEnd: clearDrag,
      };
    },
    [clearDrag, draggedId, enabled, onReorder, overId, ownedIndexById],
  );

  return { getHandlers };
}

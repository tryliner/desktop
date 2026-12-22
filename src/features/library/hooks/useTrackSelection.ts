import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface UseTrackSelectionOptions {
  orderedKeys: readonly string[];
  enableShortcuts?: boolean;
}

export interface ToggleSelectOptions {
  shiftKey?: boolean;
}

export function useTrackSelection({
  orderedKeys,
  enableShortcuts = true,
}: UseTrackSelectionOptions) {
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedSet, setSelectedSet] = useState<Set<string>>(() => new Set());
  const anchorIndexRef = useRef<number | null>(null);

  const orderedKeysRef = useRef(orderedKeys);
  orderedKeysRef.current = orderedKeys;

  useEffect(() => {
    const valid = new Set(orderedKeys);
    setSelectedSet((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (valid.has(key)) next.add(key);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [orderedKeys]);

  const isSelecting = selectionMode || selectedSet.size > 0;

  const isSelected = useCallback(
    (key: string) => selectedSet.has(key),
    [selectedSet],
  );

  const toggle = useCallback(
    (key: string, index: number, options?: ToggleSelectOptions) => {
      const keys = orderedKeysRef.current;
      if (options?.shiftKey && anchorIndexRef.current !== null) {
        const start = Math.max(0, Math.min(anchorIndexRef.current, index));
        const end = Math.min(
          keys.length - 1,
          Math.max(anchorIndexRef.current, index),
        );
        setSelectedSet((prev) => {
          const next = new Set(prev);
          for (let i = start; i <= end; i++) {
            const k = keys[i];
            if (k) next.add(k);
          }
          return next;
        });
        setSelectionMode(true);
        return;
      }

      setSelectedSet((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
      anchorIndexRef.current = index;
      setSelectionMode(true);
    },
    [],
  );

  const selectAll = useCallback(() => {
    setSelectedSet(new Set(orderedKeysRef.current));
    setSelectionMode(true);
  }, []);

  const clear = useCallback(() => {
    setSelectedSet(new Set());
    setSelectionMode(false);
    anchorIndexRef.current = null;
  }, []);

  const toggleSelectionMode = useCallback(() => {
    setSelectionMode((prev) => {
      if (prev) {
        setSelectedSet(new Set());
        anchorIndexRef.current = null;
        return false;
      }
      return true;
    });
  }, []);

  const selectedIndices = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < orderedKeys.length; i++) {
      if (selectedSet.has(orderedKeys[i])) out.push(i);
    }
    return out;
  }, [orderedKeys, selectedSet]);

  useEffect(() => {
    if (!enableShortcuts || !isSelecting) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        clear();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        if (orderedKeysRef.current.length === 0) return;
        e.preventDefault();
        selectAll();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [clear, enableShortcuts, isSelecting, selectAll]);

  return {
    selectionMode,
    isSelecting,
    selectedSet,
    selectedCount: selectedSet.size,
    selectedIndices,
    isSelected,
    toggle,
    selectAll,
    clear,
    toggleSelectionMode,
  };
}

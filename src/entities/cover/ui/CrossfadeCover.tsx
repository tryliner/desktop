import { useCallback, useState } from "react";
import { motion, useReducedMotion, type Transition } from "framer-motion";
import CoverImage from "@/entities/cover/ui/CoverImage";
import { isCoverReady } from "@/shared/cover/coverArt";
import { rollEase } from "@/shared/ui/TextRoll";

export const TRACK_SWAP_EASE = [0.22, 1, 0.36, 1] as const;
export const COVER_FADE = { duration: 0.25, ease: TRACK_SWAP_EASE };
const COVER_TURN = { duration: 0.26, ease: rollEase };

export interface CrossfadeCoverProps {
  url: string;
  imageClassName?: string;
  sizes?: string;
  transition?: Transition;
  placeholder?: boolean;
  unoptimized?: boolean;
  /** the new cover rolls in from this side over the old one, 1 is from below */
  turn?: 1 | -1;
}

interface CoverLayerState {
  layers: string[];
  loaded: ReadonlySet<string>;
}

export function CrossfadeCover({
  url,
  imageClassName = "object-cover",
  sizes,
  transition,
  placeholder = true,
  unoptimized,
  turn,
}: CrossfadeCoverProps) {
  const [state, setState] = useState<CoverLayerState>(() => {
    if (!url) return { layers: [], loaded: new Set() };
    const loaded = new Set<string>();
    if (isCoverReady(url)) loaded.add(url);
    return { layers: [url], loaded };
  });

  if (!url && state.layers.length > 0) {
    setState({ layers: [], loaded: new Set() });
  } else if (url && state.layers[state.layers.length - 1] !== url) {
    const nextLayers = [...state.layers.filter((layer) => layer !== url), url];
    const nextLoaded = new Set(state.loaded);
    if (isCoverReady(url)) nextLoaded.add(url);
    setState({ layers: nextLayers, loaded: nextLoaded });
  }

  const calm = useReducedMotion();
  const side = calm ? 0 : (turn ?? 0);

  const markLoaded = useCallback((layer: string) => {
    setState((current) => {
      if (current.loaded.has(layer)) return current;
      const nextLoaded = new Set(current.loaded);
      nextLoaded.add(layer);
      return { layers: current.layers, loaded: nextLoaded };
    });
  }, []);

  const dropBelow = useCallback((layer: string) => {
    setState((current) => {
      const index = current.layers.indexOf(layer);
      if (index <= 0) return current;
      const nextLayers = current.layers.slice(index);
      const keep = new Set(nextLayers);
      const nextLoaded = new Set(
        [...current.loaded].filter((item) => keep.has(item)),
      );
      return { layers: nextLayers, loaded: nextLoaded };
    });
  }, []);

  const isLayerLoaded = (layer: string) =>
    state.loaded.has(layer) || isCoverReady(layer);

  const nothingShown = !state.layers.some(isLayerLoaded);

  return (
    <>
      {placeholder && !url && (
        <div className="absolute inset-0 bg-bg-elevated" />
      )}
      {placeholder && nothingShown && url && (
        <div className="absolute inset-0 animate-pulse bg-bg-elevated" />
      )}
      {state.layers.map((layer, index) => {
        const ready = isLayerLoaded(layer);
        const covered = state.layers.slice(index + 1).some(isLayerLoaded);
        const alone = state.layers.length === 1;
        return (
          <motion.div
            key={layer}
            className="absolute inset-0"
            initial={{
              opacity: ready && alone ? 1 : 0,
              y: alone ? "0%" : `${side * 13}%`,
              scale: alone || !side ? 1 : 1.04,
            }}
            animate={{
              opacity: ready ? 1 : 0,
              y: covered ? `${side * -6.5}%` : ready ? "0%" : undefined,
              scale: covered && side ? 1.07 : ready ? 1 : undefined,
            }}
            transition={transition ?? (side ? COVER_TURN : COVER_FADE)}
            onAnimationComplete={() => {
              if (ready) dropBelow(layer);
            }}
          >
            <CoverImage
              src={layer}
              alt=""
              fill
              priority
              sizes={sizes}
              unoptimized={unoptimized}
              draggable={false}
              onLoad={() => markLoaded(layer)}
              className={imageClassName}
            />
          </motion.div>
        );
      })}
    </>
  );
}

export default CrossfadeCover;

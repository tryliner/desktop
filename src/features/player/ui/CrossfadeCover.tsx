import { useCallback, useState } from "react";
import { motion, type Transition } from "framer-motion";
import CoverImage from "@/entities/cover/ui/CoverImage";
import { isCoverReady } from "@/entities/cover/lib/coverArt";

export const TRACK_SWAP_EASE = [0.22, 1, 0.36, 1] as const;
export const COVER_FADE = { duration: 0.25, ease: TRACK_SWAP_EASE };
export const TEXT_SWAP = { duration: 0.2, ease: TRACK_SWAP_EASE };

export interface CrossfadeCoverProps {
  url: string;
  imageClassName?: string;
  sizes?: string;
  transition?: Transition;
  placeholder?: boolean;
  unoptimized?: boolean;
}

interface CoverLayerState {
  layers: string[];
  loaded: ReadonlySet<string>;
}

export function CrossfadeCover({
  url,
  imageClassName = "object-cover",
  sizes,
  transition = COVER_FADE,
  placeholder = true,
  unoptimized,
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
      {state.layers.map((layer) => {
        const ready = isLayerLoaded(layer);
        return (
          <motion.div
            key={layer}
            className="absolute inset-0"
            initial={{ opacity: ready && state.layers.length === 1 ? 1 : 0 }}
            animate={{ opacity: ready ? 1 : 0 }}
            transition={transition}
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

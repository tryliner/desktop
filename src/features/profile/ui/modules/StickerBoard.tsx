import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Emoji } from "react-apple-emojis";
import { cn } from "@/shared/lib";
import { UserAvatar } from "@/shared/ui";
import { scatterStickers, type ScatterLayout } from "../../lib/scatterStickers";
import type { ProfileSticker } from "../../model/types";
import { useBoardPan } from "./useBoardPan";

const ROUND = { borderRadius: "50%" };
const STICKER_LIMIT = 30;
const BADGE_DROP = 10;
const TILTS = [-5, 3, -2, 4, -4, 2, 5, -3];

function byEmojiFirst(a: ProfileSticker, b: ProfileSticker) {
  return Number(Boolean(b.emoji)) - Number(Boolean(a.emoji));
}

function tiltedBox(element: HTMLElement | null, tilt: number) {
  const width = element?.offsetWidth ?? 0;
  const height = element?.offsetHeight ?? 0;
  const angle = (Math.abs(tilt) * Math.PI) / 180;
  return {
    width: Math.ceil(width * Math.cos(angle) + height * Math.sin(angle)),
    height: Math.ceil(width * Math.sin(angle) + height * Math.cos(angle)),
    chipWidth: width,
    chipHeight: height,
  };
}

interface StickerChipProps {
  sticker: ProfileSticker;
  tilt: number;
  position?: { x: number; y: number };
  chipRef: (element: HTMLLIElement | null) => void;
}

function StickerChip({ sticker, tilt, position, chipRef }: StickerChipProps) {
  return (
    <li
      ref={chipRef}
      className={cn(
        "absolute top-0 left-0 flex w-max max-w-48 items-center gap-1.5 rounded-item bg-fill py-1 pr-3 pl-1 whitespace-nowrap shadow-[0_6px_20px_rgb(0_0_0/0.18)] backdrop-blur-md",
        !position && "invisible",
      )}
      style={{ rotate: `${tilt}deg`, left: position?.x, top: position?.y }}
    >
      <span className="relative flex shrink-0">
        <UserAvatar user={sticker.author} size={24} style={ROUND} />
        {sticker.emoji ? (
          <span className="absolute -right-1.5 -bottom-2.5 flex size-5 items-center justify-center rounded-full bg-text-primary">
            <Emoji name={sticker.emoji} width={13} />
          </span>
        ) : null}
      </span>
      <span className="truncate text-label font-[500] text-text-primary">
        {sticker.text}
      </span>
    </li>
  );
}

interface StickerBoardProps {
  stickers: ProfileSticker[];
}

export function StickerBoard({ stickers }: StickerBoardProps) {
  const shown = useMemo(
    () => [...stickers].sort(byEmojiFirst).slice(0, STICKER_LIMIT),
    [stickers],
  );
  const chipRefs = useRef<(HTMLLIElement | null)[]>([]);
  const [layout, setLayout] = useState<ScatterLayout | null>(null);
  const { viewportRef, boardRef, pannable, panning, onPointerDown } =
    useBoardPan(layout?.origin ?? null);

  useLayoutEffect(() => {
    const measure = () => {
      const boxes = shown.map((sticker, index) => {
        const box = tiltedBox(
          chipRefs.current[index],
          TILTS[index % TILTS.length],
        );
        return {
          ...box,
          height: box.height + (sticker.emoji ? BADGE_DROP : 0),
        };
      });
      const scattered = scatterStickers(boxes);
      setLayout({
        ...scattered,
        positions: scattered.positions.map((position, index) => ({
          x: position.x + (boxes[index].width - boxes[index].chipWidth) / 2,
          y:
            position.y +
            (boxes[index].height -
              (shown[index].emoji ? BADGE_DROP : 0) -
              boxes[index].chipHeight) /
              2,
        })),
      });
    };
    measure();
    void document.fonts.ready.then(measure);
  }, [shown]);

  return (
    <div
      ref={viewportRef}
      onPointerDown={onPointerDown}
      className={cn(
        "relative -mx-3 -mb-3 h-36 touch-none overflow-hidden select-none [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,#000_28px,#000_calc(100%-28px),transparent),linear-gradient(to_bottom,transparent,#000_22px,#000_calc(100%-22px),transparent)]",
        pannable && (panning ? "cursor-grabbing" : "cursor-grab"),
      )}
    >
      <ul
        ref={boardRef}
        className="absolute top-0 left-0 m-0 list-none p-0 will-change-transform"
        style={
          layout ? { width: layout.width, height: layout.height } : undefined
        }
      >
        {shown.map((sticker, index) => (
          <StickerChip
            key={index}
            sticker={sticker}
            tilt={TILTS[index % TILTS.length]}
            position={layout?.positions[index]}
            chipRef={(element) => {
              chipRefs.current[index] = element;
            }}
          />
        ))}
      </ul>
    </div>
  );
}

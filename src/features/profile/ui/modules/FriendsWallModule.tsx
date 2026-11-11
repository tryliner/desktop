import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import emojiData from "react-apple-emojis/src/data.json";
import type { WallSticker } from "../../model/modules";
import type { ModuleSize } from "../../model/types";

interface FriendsWallModuleProps {
  ownerName: string;
  total: number;
  stickers: WallSticker[];
  onLeaveSticker?: () => void;
  size: ModuleSize;
}

interface Slot {
  x: number;
  y: number;
  rotate?: number;
  pill: number;
  pillTop?: number;
  dashed?: boolean;
}

interface GlowBox {
  left: number;
  top: number;
  width: number;
  height: number;
  rotate: number;
  opacity: number;
}

interface Layout {
  titleLeft: number;
  counterRight: number;
  counterTop: number;
  slots: Slot[];
  glows: GlowBox[];
}

const GROUP_PILL_TOP = 15.2;
const BADGE_LEFT = 15;
const BADGE_DROP = 12.8;

const MAIN_GLOW: Omit<GlowBox, "left" | "top"> = {
  width: 308.4,
  height: 125.2,
  rotate: 0.95,
  opacity: 0.6,
};

function groupSlot(x: number, y: number, rotate = 0, dashed = false): Slot {
  return { x, y, rotate, pill: -6.67, pillTop: GROUP_PILL_TOP, dashed };
}

function pillSlot(x: number, y: number, pill: number): Slot {
  return { x, y, pill };
}

const LAYOUTS: Record<string, Layout> = {
  "1x1": {
    titleLeft: 13,
    counterRight: 12,
    counterTop: 14,
    slots: [
      groupSlot(13, 51),
      groupSlot(72.4, 94, 9.44, true),
      pillSlot(18.2, 153, 4.06),
    ],
    glows: [{ ...MAIN_GLOW, left: 11.1, top: 137 }],
  },
  "2x1": {
    titleLeft: 13,
    counterRight: 20,
    counterTop: 16,
    slots: [
      groupSlot(20, 51),
      groupSlot(161, 47, 0, true),
      pillSlot(74.4, 100, 0.72),
      pillSlot(241, 93.7, -10.86),
      pillSlot(300.1, 116, 3.85),
      pillSlot(168, 145.2, -7.98),
      pillSlot(24.2, 144, 4.06),
    ],
    glows: [{ ...MAIN_GLOW, left: 67.1, top: 146 }],
  },
  "1x2": {
    titleLeft: 13,
    counterRight: 12,
    counterTop: 14,
    slots: [
      groupSlot(13, 51),
      groupSlot(72.4, 94, 9.44, true),
      pillSlot(18.2, 153, 4.06),
      pillSlot(66, 202, -5.5),
      pillSlot(20, 250, 3.2),
      pillSlot(68, 298, -8),
      pillSlot(14, 346, 5),
      pillSlot(62, 392, -4),
    ],
    glows: [
      { ...MAIN_GLOW, left: 11.1, top: 361 },
      { ...MAIN_GLOW, left: -60, top: 120, opacity: 0.28 },
    ],
  },
  "2x2": {
    titleLeft: 13,
    counterRight: 20,
    counterTop: 16,
    slots: [
      groupSlot(20, 51),
      groupSlot(250, 58, 0, true),
      pillSlot(150, 106, 0.72),
      pillSlot(30, 162, 4.06),
      pillSlot(280, 205, -10.86),
      pillSlot(180, 270, -6),
      pillSlot(30, 324, -5),
      pillSlot(300, 345, -7),
      pillSlot(80, 392, 4),
      pillSlot(310, 130, 3.85),
      pillSlot(200, 172, -7.98),
      pillSlot(60, 222, 3),
      pillSlot(320, 284, 4),
      pillSlot(150, 342, 5),
      pillSlot(220, 396, -4),
    ],
    glows: [
      { ...MAIN_GLOW, left: 40, top: 330, width: 400, height: 170 },
      {
        ...MAIN_GLOW,
        left: 150,
        top: -30,
        width: 330,
        height: 110,
        opacity: 0.22,
      },
    ],
  },
};

const EMOJI_BY_CODEPOINTS = new Map<string, string>();

for (const [name, file] of Object.entries(emojiData.emojis)) {
  const hex = file
    .replace(".png", "")
    .split("_")
    .find((part) => /^[0-9a-f]+(-[0-9a-f]+)*$/.test(part) && /\d/.test(part));
  if (hex && !EMOJI_BY_CODEPOINTS.has(hex)) EMOJI_BY_CODEPOINTS.set(hex, name);
}

function emojiSrc(emoji: string): string | null {
  const points = Array.from(emoji, (char) => char.codePointAt(0)!.toString(16));
  const bare = points.filter((point) => point !== "fe0f").join("-");
  const name =
    EMOJI_BY_CODEPOINTS.get(bare) ?? EMOJI_BY_CODEPOINTS.get(points.join("-"));
  const file = name
    ? (emojiData.emojis as Record<string, string>)[name]
    : undefined;
  return file ? emojiData.baseUrl + file : null;
}

function Glow({ src, box }: { src: string; box: GlowBox }) {
  return (
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      className="pointer-events-none absolute -z-10 rounded-[27px] object-cover select-none"
      style={{
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
        opacity: box.opacity,
        transform: `rotate(${box.rotate}deg)`,
        filter: "blur(46.1px)",
      }}
    />
  );
}

function DashedOutline() {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <rect
        width="100%"
        height="100%"
        rx="36"
        ry="36"
        fill="none"
        stroke="rgb(255 255 255 / 0.58)"
        strokeWidth="1"
        strokeDasharray="4 4"
      />
    </svg>
  );
}

function Badge({ emoji, top }: { emoji: string; top: number }) {
  const src = emojiSrc(emoji);
  return (
    <span
      className="absolute flex h-[23px] w-[24px] items-center justify-center rounded-full bg-white"
      style={{ left: BADGE_LEFT, top }}
    >
      {src ? (
        <img
          src={src}
          alt={emoji}
          draggable={false}
          className="size-[18px] rotate-[8.48deg] select-none"
        />
      ) : (
        <span className="rotate-[8.48deg] text-[14px] leading-none">
          {emoji}
        </span>
      )}
    </span>
  );
}

function StickerPill({ sticker, slot }: { sticker: WallSticker; slot: Slot }) {
  const pillTop = slot.pillTop ?? 0;
  return (
    <li
      className="pointer-events-none absolute m-0 list-none p-0"
      style={{
        left: slot.x,
        top: slot.y,
        transformOrigin: "0 0",
        transform: slot.rotate ? `rotate(${slot.rotate}deg)` : undefined,
      }}
    >
      <div
        className="absolute flex h-[31px] w-max max-w-[190px] items-center gap-[7px] rounded-[36px] bg-[rgb(90_90_90/0.36)] pr-[14px] pl-[4px]"
        style={{
          top: pillTop,
          transformOrigin: "0 0",
          transform: `rotate(${slot.pill}deg)`,
        }}
      >
        <span className="size-[25px] shrink-0 overflow-hidden rounded-full bg-[#d9d9d9]">
          {sticker.author.avatarUrl ? (
            <img
              src={sticker.author.avatarUrl}
              alt=""
              draggable={false}
              className="size-full object-cover select-none"
            />
          ) : null}
        </span>
        <span className="min-w-0 truncate text-[14px] leading-[13.67px] font-[500] tracking-[-0.7px] whitespace-nowrap text-white">
          {sticker.text}
        </span>
        {slot.dashed ? <DashedOutline /> : null}
      </div>
      {sticker.emoji ? (
        <Badge emoji={sticker.emoji} top={pillTop + BADGE_DROP} />
      ) : null}
    </li>
  );
}

function PlusIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 14 14"
      className="size-[14px] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      <path d="M7 2.33V11.67M2.33 7H11.67" />
    </svg>
  );
}

const EMPTY_GLOW_POINTS =
  "0,125.5 78.5,147 112,25 78.5,325 324.5,0 191.5,336.5 425,25 371,346 471.5,147 422.5,353.5";

function EmptyWall({
  ownerName,
  onLeaveSticker,
}: {
  ownerName: string;
  onLeaveSticker?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <svg
        aria-hidden
        width="665"
        height="354"
        viewBox="0 0 665 354"
        className="pointer-events-none absolute -z-10 overflow-visible"
        style={{ left: -234, top: -98, filter: "blur(17.75px)" }}
      >
        <polyline
          points={EMPTY_GLOW_POINTS}
          fill="none"
          stroke="rgb(255 255 255 / 0.3)"
          strokeWidth="5"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-[13px] text-center">
        <p className="m-0 text-[16px] leading-[15.62px] font-[600] tracking-[-0.16px] text-white">
          {t("profile.wall_empty")}
        </p>
        <p className="m-0 mt-[9.4px] max-w-full text-[12px] leading-[11.72px] font-[400] tracking-[-0.12px] text-white/60">
          {t("profile.wall_empty_hint", { name: ownerName })}
        </p>
        <button
          type="button"
          onClick={onLeaveSticker}
          className="mt-[22px] flex h-[34px] items-center gap-[6px] rounded-full bg-white px-[13.5px] text-[12px] leading-[11.72px] font-[500] tracking-[-0.12px] whitespace-nowrap text-black"
        >
          <PlusIcon />
          {t("profile.wall_leave")}
        </button>
      </div>
    </>
  );
}

export function FriendsWallModule({
  ownerName,
  total,
  stickers,
  onLeaveSticker,
  size,
}: FriendsWallModuleProps) {
  const { t } = useTranslation();
  const key = `${size.w}x${size.h}`;
  const layout = LAYOUTS[key] ?? LAYOUTS["1x1"]!;

  const ordered = [
    ...stickers.filter((sticker) => sticker.emoji),
    ...stickers.filter((sticker) => !sticker.emoji),
  ];
  const placed = ordered.slice(0, layout.slots.length);
  const glowSources = placed
    .map((sticker) => sticker.author.avatarUrl)
    .filter((src): src is string => Boolean(src));
  const mainGlow = placed[1]?.author.avatarUrl ?? glowSources[0];

  return (
    <section
      data-size={key}
      className="relative isolate size-full overflow-hidden rounded-[14px] bg-[rgb(119_119_119/0.05)]"
    >
      {stickers.length === 0 ? (
        <EmptyWall ownerName={ownerName} onLeaveSticker={onLeaveSticker} />
      ) : (
        <>
          {layout.glows.map((box, index) => {
            const src =
              index === 0
                ? mainGlow
                : (glowSources[index + 1] ?? glowSources[index]);
            return src ? <Glow key={index} src={src} box={box} /> : null;
          })}
          <h3
            className="absolute m-0 text-[16px] leading-[15.62px] font-[600] tracking-[-0.16px] text-white"
            style={{ left: layout.titleLeft, top: 12 }}
          >
            {t("profile.wall_title")}
          </h3>
          <span
            className={cn(
              "absolute text-right text-[12px] leading-[11.72px] font-[500] tracking-[-0.12px] whitespace-nowrap text-white/70",
            )}
            style={{ right: layout.counterRight, top: layout.counterTop }}
          >
            {t("profile.wall_stickers", { count: total })}
          </span>
          <ul className="m-0 list-none p-0">
            {placed.map((sticker, index) => (
              <StickerPill
                key={sticker.id}
                sticker={sticker}
                slot={layout.slots[index]!}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

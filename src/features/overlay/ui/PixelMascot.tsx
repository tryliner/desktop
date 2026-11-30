import { useLayoutEffect, useState, type CSSProperties } from "react";
import { motion } from "framer-motion";

// a little pixel critter, an easter egg of the overlay settings: X body, E eye
const MASCOT_REST = [
  "..............",
  "..............",
  "...XXXXXXXX...",
  "...XEXXXXEX...",
  ".XXXXXXXXXXXX.",
  "...XXXXXXXX...",
  "...XXXXXXXX...",
  "...X.X..X.X...",
];
// eyes shut for a blink
const MASCOT_BLINK = MASCOT_REST.map((row) => row.replace(/E/g, "X"));
// the bounce's dip: squished a pixel lower and wider, arms spread, little legs splayed
const MASCOT_SQUISH = [
  "..............",
  "..............",
  "..............",
  "..XXXXXXXXXX..",
  "..XXEXXXXEXX..",
  "XXXXXXXXXXXXXX",
  "..XXXXXXXXXX..",
  "..X..X..X..X..",
];
// springing up leaning left, a pixel over, waving the left arm, the right one hanging
const MASCOT_SWAY = [
  "..............",
  "..XXXXXXXX....",
  "X.XEXXXXEX....",
  "XXXXXXXXXXX...",
  "..XXXXXXXX.X..",
  "..XXXXXXXX....",
  "..X.X..X.X....",
  "..X.X..X.X....",
];
const mirrored = (frame: string[]) =>
  frame.map((row) => [...row].reverse().join(""));
// frame by frame, no tweening: dip, spring up to the left, land; dip, to the right, land
const MASCOT_DANCE = [
  MASCOT_SQUISH,
  MASCOT_SWAY,
  MASCOT_REST,
  MASCOT_SQUISH,
  mirrored(MASCOT_SWAY),
  MASCOT_REST,
];
// turning round, drawn frame by frame: side on to the right, its back (no eyes), side on to
// the left, and facing front again
const MASCOT_SIDE = [
  "..............",
  "..............",
  "....XXXXXX....",
  "....XXXXEX....",
  "....XXXXXXXX..",
  "....XXXXXX....",
  "....XXXXXX....",
  "....X.X.X.X...",
];
const MASCOT_TURN = [
  MASCOT_SIDE,
  MASCOT_BLINK,
  mirrored(MASCOT_SIDE),
  MASCOT_REST,
];
const TURN_STEP_MS = 90;
// it blinks on every fourth round of the dance, and now and then while standing still
const BLINK_EVERY_ROUNDS = 4;
const IDLE_BLINK_EVERY_TICKS = 24;
const MASCOT_COLORS: Record<string, string> = { X: "#d97757", E: "#000000" };
const MASCOT_COLS = MASCOT_REST[0]!.length;
const MASCOT_ROWS = MASCOT_REST.length;
const DANCE_STEP_MS = 160;

function mascotFrame(tick: number, dancing: boolean): string[] {
  if (!dancing)
    return tick % IDLE_BLINK_EVERY_TICKS === IDLE_BLINK_EVERY_TICKS - 1
      ? MASCOT_BLINK
      : MASCOT_REST;
  const frame = MASCOT_DANCE[tick % MASCOT_DANCE.length]!;
  const round = Math.floor(tick / MASCOT_DANCE.length);
  return frame === MASCOT_REST &&
    round % BLINK_EVERY_ROUNDS === BLINK_EVERY_ROUNDS - 1
    ? MASCOT_BLINK
    : frame;
}

// the hop moves in whole steps too, like a sprite would
const steps =
  (count: number) =>
  (t: number): number =>
    Math.round(t * count) / count;

export interface PixelMascotProps {
  /** every new value makes it hop and turn round once */
  hopKey: string;
  /** dances while true, stands and blinks otherwise */
  dancing: boolean;
  /** screen pixels per sprite pixel */
  pixel?: number;
  /** where it sits (it is absolutely positioned by its parent's rules) */
  className?: string;
  style?: CSSProperties;
}

/** Dances frame by frame; on every new `hopKey` it hops and turns once around itself. */
export function PixelMascot({
  hopKey,
  dancing,
  pixel = 2,
  className,
  style,
}: PixelMascotProps) {
  const [tick, setTick] = useState(0);

  // a dance starts from its first frame; standing still it keeps ticking only to blink
  useLayoutEffect(() => {
    setTick(0);
    const timer = window.setInterval(
      () => setTick((current) => current + 1),
      DANCE_STEP_MS,
    );
    return () => window.clearInterval(timer);
  }, [dancing]);

  // each hop plays the turn once, over whatever the dance is doing
  const [turn, setTurn] = useState<number | null>(null);
  useLayoutEffect(() => {
    setTurn(0);
    const timer = window.setInterval(() => {
      setTurn((current) =>
        current === null || current + 1 >= MASCOT_TURN.length
          ? null
          : current + 1,
      );
    }, TURN_STEP_MS);
    const done = window.setTimeout(
      () => window.clearInterval(timer),
      TURN_STEP_MS * MASCOT_TURN.length,
    );
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(done);
    };
  }, [hopKey]);
  const frame = turn !== null ? MASCOT_TURN[turn]! : mascotFrame(tick, dancing);

  return (
    <motion.div
      key={hopKey}
      aria-hidden
      className={className}
      style={{
        ...style,
        width: MASCOT_COLS * pixel,
        height: MASCOT_ROWS * pixel,
      }}
      animate={{ y: [0, -4 * pixel, 0] }}
      transition={{
        duration: (TURN_STEP_MS * MASCOT_TURN.length) / 1000,
        ease: steps(4),
      }}
    >
      <svg
        width={MASCOT_COLS * pixel}
        height={MASCOT_ROWS * pixel}
        viewBox={`0 0 ${MASCOT_COLS} ${MASCOT_ROWS}`}
        shapeRendering="crispEdges"
        className="block"
      >
        {frame.flatMap((row, y) =>
          [...row].map((cell, x) =>
            MASCOT_COLORS[cell] ? (
              <rect
                key={`${x}:${y}`}
                x={x}
                y={y}
                width={1}
                height={1}
                fill={MASCOT_COLORS[cell]}
              />
            ) : null,
          ),
        )}
      </svg>
    </motion.div>
  );
}

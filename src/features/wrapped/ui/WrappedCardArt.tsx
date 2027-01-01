import { memo } from "react";
import { outline, type Shadow } from "../lib/cardLight";

const WIDTH = 361;
const HEIGHT = 148;
const ROOM = { x: -60, y: -140, width: 520, height: 430 };
const GLOW = [
  [0, 1],
  [0.473, 0.86],
  [1, 0.5],
] as const;

const SHADOWS: Shadow[] = [
  {
    spine: [
      [-6, -30, 22],
      [50, 60, 18],
      [112, 170, 24],
    ],
    alpha: [1, 1, 0.7],
  },
  {
    spine: [
      [118, -30, 10],
      [172, 60, 9],
      [232, 170, 14],
    ],
    alpha: [1, 0.9, 0.4],
  },
  {
    spine: [
      [214, -30, 16],
      [270, 60, 15],
      [336, 170, 22],
    ],
    alpha: [1, 1, 0.7],
  },
  {
    spine: [
      [338, -30, 18],
      [384, 60, 24],
      [430, 170, 30],
    ],
    alpha: [1, 1, 0.8],
  },
];

/** the liner mark, blurred and lit like the wave's rays in the phone app */
function WrappedCardArt({ mark }: { mark: string }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      <defs>
        <filter id="wrapped-soft" filterUnits="userSpaceOnUse" {...ROOM}>
          <feGaussianBlur stdDeviation="12" />
        </filter>
        <filter id="wrapped-blur" filterUnits="userSpaceOnUse" {...ROOM}>
          <feGaussianBlur stdDeviation="13" />
        </filter>
        <linearGradient id="wrapped-glow" x1="0" x2="0" y1="0" y2="1">
          {GLOW.map(([offset, alpha]) => (
            <stop
              key={offset}
              offset={offset}
              stopColor="var(--ray)"
              stopOpacity={alpha}
            />
          ))}
        </linearGradient>
        <mask
          id="wrapped-mark"
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={WIDTH}
          height={HEIGHT}
        >
          <g filter="url(#wrapped-blur)">
            <path
              d={mark}
              fill="#fff"
              transform="translate(196 72) rotate(-13.75) scale(6.667) translate(-22.5 -17.5)"
            />
          </g>
        </mask>
        {SHADOWS.map(({ spine, alpha }, index) => {
          const top = spine[0]![1];
          const bottom = spine[spine.length - 1]![1];
          return (
            <linearGradient
              key={index}
              id={`wrapped-shade-${index}`}
              gradientUnits="userSpaceOnUse"
              x1="0"
              x2="0"
              y1={top}
              y2={bottom}
            >
              {spine.map(([, y], stop) => (
                <stop
                  key={y}
                  offset={(y - top) / (bottom - top)}
                  stopColor="var(--night)"
                  stopOpacity={alpha[stop]}
                />
              ))}
            </linearGradient>
          );
        })}
      </defs>
      <g mask="url(#wrapped-mark)">
        <rect width={WIDTH} height={HEIGHT} fill="url(#wrapped-glow)" />
        {SHADOWS.map((shadow, index) => (
          <polygon
            key={index}
            points={outline(shadow)}
            fill={`url(#wrapped-shade-${index})`}
            filter="url(#wrapped-soft)"
          />
        ))}
      </g>
    </svg>
  );
}

export default memo(WrappedCardArt);

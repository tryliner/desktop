import { memo, useEffect, useRef, useState } from "react";
import CoverImage from "@/features/covers/ui/CoverImage";
import { loadCoverElement } from "@/features/covers/lib/coverArt";
import { useTranslation } from "@/languages";
import { useCoverFluidColors } from "../hooks/useCoverFluidColors";

export interface DailyMixCoverProps {
  coverUrl?: string;
  mixNumber?: string | number;
  mixLabel?: string;
  imageLoaded: boolean;
  onLoad?: () => void;
}

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const DITHER_CELL = 5;

const mixLabelVariation = (xopq: number) =>
  `'wght' 649, 'XOPQ' ${xopq}, 'YTAS' 739, 'YTDE' -224, 'YTLC' 494, 'YTUC' 667, 'wdth' 151, 'opsz' 144`;

const mixLabelStyle: React.CSSProperties = {
  fontFamily: "var(--font-roboto-flex), sans-serif",
  fontWeight: 649,
  fontVariationSettings: mixLabelVariation(100),
  lineHeight: 0.8,
  letterSpacing: "-0.04em",
};

// Lower XOPQ compensates for scaleX so the curved stem matches the weight of МИК.
const stretchedCStyle: React.CSSProperties = {
  fontVariationSettings: mixLabelVariation(74),
  transform: "scaleX(1.37)",
};

const mixNumberStyle: React.CSSProperties = {
  fontFamily: "var(--font-roboto-flex), sans-serif",
  fontWeight: 523,
  fontVariationSettings:
    "'wght' 523, 'GRAD' 77, 'XOPQ' 148, 'XTRA' 548, 'YOPQ' 110, 'YTAS' 741, 'YTDE' -305, 'YTFI' 640, 'YTLC' 525, 'YTUC' 748, 'wdth' 121, 'opsz' 144",
  lineHeight: 0.8,
  letterSpacing: "-0.02em",
};

function drawDitheredCover(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
): boolean {
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  const w = Math.max(1, Math.round(canvas.clientWidth || 175));
  const h = Math.max(1, Math.round(canvas.clientHeight || 175));
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  if (!imgW || !imgH) return false;

  const offscreen = document.createElement("canvas");
  offscreen.width = w;
  offscreen.height = h;
  const octx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!octx) return false;

  // object-cover crop
  const imgAspect = imgW / imgH;
  const boxAspect = w / h;
  let drawW = w;
  let drawH = h;
  let drawX = 0;
  let drawY = 0;
  if (boxAspect > imgAspect) {
    drawH = w / imgAspect;
    drawY = (h - drawH) / 2;
  } else {
    drawW = h * imgAspect;
    drawX = (w - drawW) / 2;
  }

  octx.drawImage(img, drawX, drawY, drawW, drawH);

  let pixels: Uint8ClampedArray;
  try {
    pixels = octx.getImageData(0, 0, w, h).data;
  } catch {
    return false;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = "#0b0b0b";
  ctx.fillRect(0, 0, w, h);

  const cols = Math.floor(w / DITHER_CELL);
  const rows = Math.floor(h / DITHER_CELL);
  const offsetX = (w - cols * DITHER_CELL) / 2 + DITHER_CELL / 2;
  const offsetY = (h - rows * DITHER_CELL) / 2 + DITHER_CELL / 2;

  for (let gy = 0; gy < rows; gy++) {
    const py = offsetY + gy * DITHER_CELL;
    const sampleY = Math.min(h - 1, Math.max(0, Math.floor(py)));
    const bayerRow = BAYER_4X4[gy & 3]!;

    for (let gx = 0; gx < cols; gx++) {
      const px = offsetX + gx * DITHER_CELL;
      const sampleX = Math.min(w - 1, Math.max(0, Math.floor(px)));
      const idx = (sampleY * w + sampleX) * 4;
      const r = pixels[idx]!;
      const g = pixels[idx + 1]!;
      const b = pixels[idx + 2]!;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      const threshold = (bayerRow[gx & 3]! + 0.5) / 16;
      // Keep midtones/highlights crisp and let shadows break up evenly via Bayer threshold
      if (lum < 0.08 && lum <= threshold * 0.25) continue;

      const boost = lum > threshold * 0.65 ? 1 : 0.72;
      const dotR = (0.85 + lum * 1.4) * boost;

      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return true;
}

function DailyMixCover({
  coverUrl,
  mixNumber,
  mixLabel,
  imageLoaded,
  onLoad,
}: DailyMixCoverProps) {
  const { color1, logoColor } = useCoverFluidColors(coverUrl);
  const { locale } = useTranslation();
  const isRu = locale === "ru";
  const namedTag = mixLabel?.trim().toUpperCase();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ditherReady, setDitherReady] = useState(false);

  useEffect(() => {
    setDitherReady(false);
    if (!coverUrl) return;
    let active = true;

    void loadCoverElement(coverUrl).then((element) => {
      if (!active || !element) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ok = drawDitheredCover(canvas, element);
      if (active) setDitherReady(ok);
    });

    return () => {
      active = false;
    };
  }, [coverUrl]);

  return (
    <div
      className={`relative isolate aspect-square w-full overflow-hidden rounded-control select-none ${
        coverUrl && (imageLoaded || ditherReady) ? "" : "bg-border-alpha-14"
      }`}
    >
      {coverUrl && (
        <CoverImage
          src={coverUrl}
          alt="Mix Cover"
          fill
          sizes="175px"
          className={`object-cover transition-all duration-300 group-hover:brightness-[1.15] ${
            imageLoaded && !ditherReady ? "opacity-100" : "opacity-0"
          }`}
          onLoad={onLoad}
        />
      )}

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 h-full w-full transition-all duration-300 group-hover:brightness-[1.15] ${
          ditherReady ? "opacity-100" : "opacity-0"
        }`}
      />

      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-500"
        style={{
          background: `linear-gradient(45deg, ${color1} 0%, rgba(0, 0, 0, 0.2) 100%)`,
        }}
      />

      <svg
        viewBox="0 0 45 35"
        className="absolute top-[12px] left-[12px] w-[22px] h-[17px] pointer-events-none transition-colors duration-500"
        style={{ fill: logoColor }}
      >
        <path d="M4 0C1.79086 0 0 1.79086 0 4V27.2081C0 30.2751 3.30951 32.201 5.97608 30.6859L13.9629 26.1478C16.6295 24.6327 19.939 26.5587 19.939 29.6256V31C19.939 33.2091 21.7298 35 23.939 35H41C43.2091 35 45 33.2091 45 31V27.5586C45 25.3494 43.2091 23.5586 41 23.5586H35.2783C33.0691 23.5586 31.2783 21.7677 31.2783 19.5586V10.0519C31.2783 6.98497 27.9688 5.05899 25.3022 6.57411L17.3153 11.1121C14.6488 12.6273 11.3393 10.7013 11.3393 7.63433V4C11.3393 1.79086 9.54843 0 7.33929 0H4Z" />
      </svg>

      {namedTag ? (
        <div className="pointer-events-none absolute inset-x-[10px] bottom-[10px] flex flex-col gap-[2px] select-none">
          <span className="text-[11px] font-semibold tracking-[0.14em] text-white/80 uppercase">
            MIX
          </span>
          <span
            className="truncate text-white text-[30px]"
            style={mixLabelStyle}
          >
            {namedTag}
          </span>
        </div>
      ) : (
        <>
          <div
            className="absolute bottom-[8px] left-[10px] flex flex-col text-white text-[44px] pointer-events-none select-none"
            style={mixLabelStyle}
          >
            {isRu ? (
              <>
                <span>МИ</span>
                <span>
                  К
                  <span
                    className="inline-block origin-left"
                    style={stretchedCStyle}
                  >
                    С
                  </span>
                </span>
              </>
            ) : (
              <span>MIX</span>
            )}
          </div>

          <span
            className="absolute bottom-[8px] right-[10px] text-white text-[46px] pointer-events-none select-none"
            style={mixNumberStyle}
          >
            {mixNumber}
          </span>
        </>
      )}
    </div>
  );
}

export default memo(DailyMixCover);

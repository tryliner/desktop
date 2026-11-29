import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const PIXEL_SIZE = 3;

/**
 * Renders Liner's signature zig-zag ribbon path onto a full-height canvas
 * and applies 4x4 ordered Bayer dithering for a crisp 1-bit pixel texture.
 */
export function DitheredLinerArt() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { resolvedTheme } = useTheme();
  // light pages get dark dots on the light canvas, dark ones light dots on black
  const dotColor =
    resolvedTheme === "light"
      ? "rgba(0, 0, 0, 0.16)"
      : "rgba(255, 255, 255, 0.22)";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const cols = Math.ceil(width / PIXEL_SIZE);
      const rows = Math.ceil(height / PIXEL_SIZE);
      if (cols <= 0 || rows <= 0) return;

      const offscreen = document.createElement("canvas");
      offscreen.width = cols;
      offscreen.height = rows;
      const octx = offscreen.getContext("2d");
      if (!octx) return;

      octx.fillStyle = "#000";
      octx.fillRect(0, 0, cols, rows);

      // Scale the 435x598 login-mark coordinate space to fill the left canvas
      const scaleX = cols / 435;
      const scaleY = rows / 598;
      const scale = Math.max(scaleX, scaleY);
      const offsetX = (cols - 435 * scale) * 0.35;
      const offsetY = (rows - 598 * scale) * 0.5;

      octx.save();
      octx.translate(offsetX, offsetY);
      octx.scale(scale, scale);

      const grad = octx.createLinearGradient(0, 0, 435, 598);
      grad.addColorStop(0, "rgba(255, 255, 255, 0.22)");
      grad.addColorStop(0.45, "rgba(255, 255, 255, 0.42)");
      grad.addColorStop(0.85, "rgba(255, 255, 255, 0.26)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0.08)");

      octx.beginPath();
      octx.moveTo(-72.3133, 578.495);
      octx.lineTo(-97, 266.762);
      octx.lineTo(134.584, 585);
      octx.lineTo(134.584, -83);
      octx.lineTo(432, 432.886);
      octx.lineTo(408.489, -83);
      octx.lineWidth = 148;
      octx.lineJoin = "miter";
      octx.strokeStyle = grad;
      octx.shadowColor = "rgba(255, 255, 255, 0.25)";
      octx.shadowBlur = 24;
      octx.stroke();
      octx.restore();

      const img = octx.getImageData(0, 0, cols, rows).data;

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = dotColor;

      for (let y = 0; y < rows; y++) {
        const bayerRow = BAYER_4X4[y & 3]!;
        for (let x = 0; x < cols; x++) {
          const lum = img[(y * cols + x) * 4]! / 255;
          const threshold = (bayerRow[x & 3]! + 0.5) / 16;
          if (lum > threshold) {
            ctx.fillRect(
              x * PIXEL_SIZE,
              y * PIXEL_SIZE,
              PIXEL_SIZE - 0.5,
              PIXEL_SIZE - 0.5,
            );
          }
        }
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [dotColor]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full select-none [mask-image:linear-gradient(to_right,black_55%,transparent_100%)]"
    />
  );
}

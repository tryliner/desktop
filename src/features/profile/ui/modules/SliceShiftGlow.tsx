import { useEffect, useRef } from "react";
import { cn } from "@/shared/lib";
import { paintSliceShift } from "./sliceShift";

interface SliceShiftGlowProps {
  src: string;
  className?: string;
}

export function SliceShiftGlow({ src, className }: SliceShiftGlowProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const image = new Image();
    const paint = () => paintSliceShift(canvas, image);
    image.addEventListener("load", paint);
    image.src = src;
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return () => {
      image.removeEventListener("load", paint);
      observer.disconnect();
    };
  }, [src]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn("pointer-events-none absolute -z-10", className)}
    />
  );
}

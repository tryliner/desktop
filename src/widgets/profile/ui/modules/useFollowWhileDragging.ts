import { useEffect } from "react";

export function useFollowWhileDragging(dragging: boolean, follow: () => void) {
  useEffect(() => {
    if (!dragging) return;
    let frame = requestAnimationFrame(function tick() {
      follow();
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [dragging, follow]);
}

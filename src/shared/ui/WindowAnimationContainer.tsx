import { type ReactNode } from "react";
import { create } from "zustand";

export type WindowAnimationPhase = "idle" | "closing";

interface WindowAnimationStore {
  phase: WindowAnimationPhase;
  triggerClose: () => void;
}

export const useWindowAnimationStore = create<WindowAnimationStore>(
  (set, get) => ({
    phase: "idle",
    triggerClose: () => {
      if (get().phase === "idle") set({ phase: "closing" });
    },
  }),
);

export function WindowAnimationContainer({
  children,
}: {
  children: ReactNode;
}) {
  const phase = useWindowAnimationStore((s) => s.phase);

  let transform = "none";
  let opacity = 1;
  let transition = "none";
  let transformOrigin = "50% 50%";

  if (phase === "closing") {
    transform = "scale(0.94) translateY(8px)";
    opacity = 0;
    transition =
      "transform 120ms cubic-bezier(0.16, 1, 0.3, 1), opacity 110ms cubic-bezier(0.16, 1, 0.3, 1)";
    transformOrigin = "50% 50%";
  }

  return (
    <div
      className="h-full w-full transform-gpu"
      style={{
        transform,
        opacity,
        transition,
        transformOrigin,
      }}
    >
      {children}
    </div>
  );
}

export default WindowAnimationContainer;

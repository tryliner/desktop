import type { ReactNode } from "react";
import { useChromeProgress } from "@/shared/lib";
import { Notch } from "@/shared/ui";

interface FullscreenTopNotchProps {
  children: ReactNode;
}

export function FullscreenTopNotch({ children }: FullscreenTopNotchProps) {
  const progress = useChromeProgress();
  return (
    <Notch
      align="center"
      tone="glass"
      blur
      progress={progress}
      className="pointer-events-auto"
      contentClassName="[&>:first-child>button]:rounded-bl-[11px] [&>:last-child>button]:rounded-br-[11px] [&>:last-child>div:first-child>button:last-child]:rounded-br-[11px]"
    >
      {children}
    </Notch>
  );
}

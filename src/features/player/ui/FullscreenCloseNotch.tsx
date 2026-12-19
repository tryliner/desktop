import { DownLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { useChromeProgress } from "@/shared/lib";
import { Notch } from "@/shared/ui";

interface FullscreenCloseNotchProps {
  onClose: () => void;
}

export function FullscreenCloseNotch({ onClose }: FullscreenCloseNotchProps) {
  const { t } = useTranslation();
  const progress = useChromeProgress();
  return (
    <Notch align="start" tone="glass" blur progress={progress}>
      <button
        type="button"
        aria-label={t("player.close_fullscreen")}
        onClick={onClose}
        data-no-window-drag
        className="inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-control border-none bg-transparent text-white/70 transition-colors select-none hover:bg-white/10 hover:text-white active:scale-95"
      >
        <DownLine size={16} />
      </button>
    </Notch>
  );
}

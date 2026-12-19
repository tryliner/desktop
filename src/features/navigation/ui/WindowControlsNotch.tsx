import { motion } from "framer-motion";
import { useChromeProgress } from "@/shared/lib";
import { Notch, type NotchProps } from "@/shared/ui";
import { useWindowState } from "../hooks/useWindowState";
import WindowControls, {
  WINDOW_CONTROLS_LAYOUT_ID,
  WINDOW_CONTROLS_MORPH,
} from "./WindowControls";

interface WindowControlsNotchProps {
  tone?: NotchProps["tone"];
  blur?: boolean;
  autoHide?: boolean;
}

export default function WindowControlsNotch({
  tone,
  blur,
  autoHide = false,
}: WindowControlsNotchProps) {
  const { usesNativeControls } = useWindowState();
  const progress = useChromeProgress(autoHide);
  if (usesNativeControls) return null;
  return (
    <motion.div
      layoutId={WINDOW_CONTROLS_LAYOUT_ID}
      transition={WINDOW_CONTROLS_MORPH}
      data-no-window-drag
      data-no-tooltip="true"
    >
      <Notch align="end" tone={tone} blur={blur} progress={progress}>
        <WindowControls bare />
      </Notch>
    </motion.div>
  );
}

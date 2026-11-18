import { type NotchProps } from "@/shared/ui";
import { useWindowState } from "../hooks/useWindowState";
import WindowControls from "./WindowControls";

interface WindowControlsNotchProps {
  tone?: NotchProps["tone"];
  blur?: boolean;
}

export default function WindowControlsNotch(_props: WindowControlsNotchProps) {
  const { usesNativeControls } = useWindowState();
  if (usesNativeControls) return null;
  return <WindowControls embedded isFullscreen />;
}

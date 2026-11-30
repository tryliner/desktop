import { useEffect } from "react";
import { useEffectiveCoverGlow } from "../store/customizationStore";
import { useAccentSync } from "./useAccentSync";

export function useThemeCustomizationSync() {
  const coverGlow = useEffectiveCoverGlow();
  useAccentSync();

  useEffect(() => {
    document.documentElement.dataset.coverGlow = coverGlow ? "on" : "off";
  }, [coverGlow]);
}

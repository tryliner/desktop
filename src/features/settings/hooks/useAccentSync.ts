import { useEffect } from "react";
import {
  DEFAULT_ACCENT,
  accentTones,
  useAccentStore,
} from "../store/accentStore";
import { useIsDarkTheme } from "../store/customizationStore";

export function useAccentSync() {
  const accent = useAccentStore((state) => state.accent);
  const dark = useIsDarkTheme();

  useEffect(() => {
    const style = document.documentElement.style;
    if (accent === DEFAULT_ACCENT) {
      style.removeProperty("--accent-brand");
      style.removeProperty("--accent-brand-text");
      style.removeProperty("--btn-primary-text");
      return;
    }
    const tones = accentTones(accent, dark);
    style.setProperty("--accent-brand", tones.fill);
    style.setProperty("--accent-brand-text", tones.text);
    style.setProperty("--btn-primary-text", tones.ink);
  }, [accent, dark]);
}

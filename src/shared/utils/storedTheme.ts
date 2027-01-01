import { bestEffort } from "@/shared/lib/bestEffort";
export function applyStoredTheme(): void {
  let stored: string | null = null;
  bestEffort(() => (stored = localStorage.getItem("theme")));
  const theme =
    stored === "light" || stored === "dark"
      ? stored
      : window.matchMedia?.("(prefers-color-scheme: dark)")?.matches
        ? "dark"
        : "light";
  const root = document.documentElement;
  root.classList.add("app-window");
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;
}

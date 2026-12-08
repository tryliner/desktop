import { QueryClient, focusManager } from "@tanstack/react-query";

focusManager.setEventListener((setFocused) => {
  if (typeof window === "undefined") return;
  const onFocus = () => setFocused(true);
  const onBlur = () => setFocused(false);
  window.addEventListener("focus", onFocus);
  window.addEventListener("blur", onBlur);
  return () => {
    window.removeEventListener("focus", onFocus);
    window.removeEventListener("blur", onBlur);
  };
});

export const queryClient = new QueryClient();

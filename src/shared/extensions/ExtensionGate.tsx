import type { ReactNode } from "react";
import { useExtensionEnabled } from "./store";

export function ExtensionGate({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return useExtensionEnabled(id) ? children : null;
}

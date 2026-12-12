import type { ComponentType } from "react";
import type { GlobalShortcutState } from "@/shared/shortcuts/shortcutsStore";

export type ScopeFilter = "mainApp" | "miniplayer" | "global";

export type ShortcutScope = "global" | "mainApp" | "miniplayer";

export interface ShortcutRowItem {
  id: string;
  scope: ShortcutScope;
  title: string;
  desc: string;
  icon: ComponentType<any>;
  value: string;
  defaultValue: string;
  onChange: (val: string) => void;
  onReset: () => void;
  validateCandidate: (candidate: string) => { conflictWith: string } | null;
  clearable?: boolean;
  status?: GlobalShortcutState;
}

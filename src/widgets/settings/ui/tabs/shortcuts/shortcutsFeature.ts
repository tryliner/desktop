export {
  useShortcutsStore,
  subscribeToGlobalShortcutStatus,
} from "@/shared/shortcuts/shortcutsStore";
export { normalizeShortcutToEnglish } from "@/shared/shortcuts/shortcutUtils";
export {
  DEFAULT_SHORTCUTS,
  OPTIONAL_GLOBAL_ACTIONS,
} from "@/shared/shortcuts/types";
export { VOLUME_STEP_OPTIONS } from "@/shared/shortcuts/volumeStep";
export { formatAcceleratorForDisplay } from "@/shared/shortcuts/shortcutMatching";
export { ShortcutRecorder } from "@/features/shortcuts";
export type {
  OptionalGlobalAction,
  GlobalShortcutsSettings,
  MainAppShortcutsSettings,
  MiniplayerShortcutsSettings,
} from "@/shared/shortcuts/types";
export type { GlobalShortcutState } from "@/shared/shortcuts/shortcutsStore";
export type { VolumeStep } from "@/shared/shortcuts/volumeStep";

export {
  useShortcutsStore,
  normalizeShortcutToEnglish,
  DEFAULT_SHORTCUTS,
  OPTIONAL_GLOBAL_ACTIONS,
  VOLUME_STEP_OPTIONS,
  formatAcceleratorForDisplay,
  subscribeToGlobalShortcutStatus,
  ShortcutRecorder,
} from "@/features/shortcuts";
export type {
  OptionalGlobalAction,
  GlobalShortcutsSettings,
  MainAppShortcutsSettings,
  MiniplayerShortcutsSettings,
  GlobalShortcutState,
  VolumeStep,
} from "@/features/shortcuts";

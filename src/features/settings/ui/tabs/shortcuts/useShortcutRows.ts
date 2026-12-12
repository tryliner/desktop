import { useCallback, useMemo, type ComponentType } from "react";
import {
  Play,
  SkipNext,
  SkipPrevious,
  VolumeLoud,
  VolumeSmall,
  VolumeCross,
  Widget5,
  MaximizeSquare,
} from "@solar-icons/react";
import {
  Search2Line,
  HeartFill,
  HeartLine,
  PlaylistFill,
  FastForwardLine,
  FastRewindLine,
  ExternalLinkLine,
} from "@mingcute/react";
import { useShortcutsStore } from "@/shared/shortcuts/shortcutsStore";
import { normalizeShortcutToEnglish } from "@/shared/shortcuts/shortcutUtils";
import {
  DEFAULT_SHORTCUTS,
  OPTIONAL_GLOBAL_ACTIONS,
  type OptionalGlobalAction,
  type GlobalShortcutsSettings,
  type MainAppShortcutsSettings,
  type MiniplayerShortcutsSettings,
} from "@/shared/shortcuts/types";
import type { ShortcutRowItem } from "./shortcutTypes";
import type { useShortcutLabels } from "./useShortcutLabels";

type ShortcutLabels = ReturnType<typeof useShortcutLabels>;
type Icon = ComponentType<any>;

const OPTIONAL_GLOBAL_ICONS: Record<OptionalGlobalAction, Icon> = {
  playPause: Play,
  nextTrack: SkipNext,
  prevTrack: SkipPrevious,
  seekForward: FastForwardLine,
  seekBackward: FastRewindLine,
  volumeUp: VolumeLoud,
  volumeDown: VolumeSmall,
  toggleMute: VolumeCross,
  showMainWindow: ExternalLinkLine,
};

const MAIN_APP_ROWS: [keyof MainAppShortcutsSettings, Icon][] = [
  ["playPause", Play],
  ["nextTrack", SkipNext],
  ["prevTrack", SkipPrevious],
  ["seekForward", FastForwardLine],
  ["seekBackward", FastRewindLine],
  ["volumeUp", VolumeLoud],
  ["volumeDown", VolumeSmall],
  ["toggleMute", VolumeCross],
  ["search", Search2Line],
  ["toggleQueue", PlaylistFill],
  ["toggleFullscreen", MaximizeSquare],
];

const MINIPLAYER_ROWS: [keyof MiniplayerShortcutsSettings, Icon][] = [
  ["playPause", Play],
  ["nextTrack", SkipNext],
  ["prevTrack", SkipPrevious],
  ["likeTrack", HeartLine],
  ["seekForward", FastForwardLine],
  ["seekBackward", FastRewindLine],
  ["volumeUp", VolumeLoud],
  ["volumeDown", VolumeSmall],
  ["focusMainWindow", ExternalLinkLine],
];

export function useShortcutRows({
  globalLabels,
  mainAppLabels,
  miniplayerLabels,
}: ShortcutLabels) {
  const global = useShortcutsStore((state) => state.global);
  const mainApp = useShortcutsStore((state) => state.mainApp);
  const miniplayer = useShortcutsStore((state) => state.miniplayer);
  const setMainAppShortcut = useShortcutsStore(
    (state) => state.setMainAppShortcut,
  );
  const setMiniplayerShortcut = useShortcutsStore(
    (state) => state.setMiniplayerShortcut,
  );
  const resetShortcut = useShortcutsStore((state) => state.resetShortcut);
  const commitGlobalShortcut = useShortcutsStore(
    (state) => state.commitGlobalShortcut,
  );
  const globalStatus = useShortcutsStore((state) => state.globalStatus);

  const validateGlobalCandidate = useCallback(
    (currentKey: keyof GlobalShortcutsSettings) => (candidate: string) => {
      const norm = normalizeShortcutToEnglish(candidate).toLowerCase();
      for (const [key, val] of Object.entries(global) as [
        keyof GlobalShortcutsSettings,
        string,
      ][]) {
        if (
          key !== currentKey &&
          normalizeShortcutToEnglish(val).toLowerCase() === norm
        ) {
          return { conflictWith: globalLabels[key].title };
        }
      }
      return null;
    },
    [global, globalLabels],
  );

  const validateMainAppCandidate = useCallback(
    (currentKey: keyof MainAppShortcutsSettings) => (candidate: string) => {
      const norm = normalizeShortcutToEnglish(candidate).toLowerCase();
      for (const [key, val] of Object.entries(mainApp) as [
        keyof MainAppShortcutsSettings,
        string,
      ][]) {
        if (
          key !== currentKey &&
          normalizeShortcutToEnglish(val).toLowerCase() === norm
        ) {
          return { conflictWith: mainAppLabels[key].title };
        }
      }
      return null;
    },
    [mainApp, mainAppLabels],
  );

  const validateMiniplayerCandidate = useCallback(
    (currentKey: keyof MiniplayerShortcutsSettings) => (candidate: string) => {
      const norm = normalizeShortcutToEnglish(candidate).toLowerCase();
      for (const [key, val] of Object.entries(miniplayer) as [
        keyof MiniplayerShortcutsSettings,
        string,
      ][]) {
        if (
          key !== currentKey &&
          normalizeShortcutToEnglish(val).toLowerCase() === norm
        ) {
          return { conflictWith: miniplayerLabels[key].title };
        }
      }
      return null;
    },
    [miniplayer, miniplayerLabels],
  );

  const allItems: ShortcutRowItem[] = useMemo(() => {
    const mainAppItems = MAIN_APP_ROWS.map(([key, icon]): ShortcutRowItem => ({
      id: `mainApp-${key}`,
      scope: "mainApp",
      title: mainAppLabels[key].title,
      desc: mainAppLabels[key].desc,
      icon,
      value: mainApp[key],
      defaultValue: DEFAULT_SHORTCUTS.mainApp[key],
      onChange: (val) => setMainAppShortcut(key, val),
      onReset: () => resetShortcut("mainApp", key),
      validateCandidate: validateMainAppCandidate(key),
    }));

    const miniplayerItems = MINIPLAYER_ROWS.map(
      ([key, icon]): ShortcutRowItem => ({
        id: `miniplayer-${key}`,
        scope: "miniplayer",
        title: miniplayerLabels[key].title,
        desc: miniplayerLabels[key].desc,
        icon,
        value: miniplayer[key],
        defaultValue: DEFAULT_SHORTCUTS.miniplayer[key],
        onChange: (val) => setMiniplayerShortcut(key, val),
        onReset: () => resetShortcut("miniplayer", key),
        validateCandidate: validateMiniplayerCandidate(key),
      }),
    );

    const fixedGlobalItems = (
      [
        ["toggleOverlay", Widget5],
        ["quickLikeSong", HeartFill],
      ] as [keyof GlobalShortcutsSettings, Icon][]
    ).map(([key, icon]): ShortcutRowItem => ({
      id: `global-${key}`,
      scope: "global",
      title: globalLabels[key].title,
      desc: globalLabels[key].desc,
      icon,
      value: global[key],
      defaultValue: DEFAULT_SHORTCUTS.global[key],
      status: globalStatus[key],
      onChange: (val) => commitGlobalShortcut(key, val),
      onReset: () => resetShortcut("global", key),
      validateCandidate: validateGlobalCandidate(key),
    }));

    const optionalGlobalItems = OPTIONAL_GLOBAL_ACTIONS.map(
      (action): ShortcutRowItem => ({
        id: `global-${action}`,
        scope: "global",
        title: globalLabels[action].title,
        desc: globalLabels[action].desc,
        icon: OPTIONAL_GLOBAL_ICONS[action],
        value: global[action],
        defaultValue: DEFAULT_SHORTCUTS.global[action],
        clearable: true,
        status: global[action] ? globalStatus[action] : undefined,
        onChange: (val) => commitGlobalShortcut(action, val),
        onReset: () => resetShortcut("global", action),
        validateCandidate: validateGlobalCandidate(action),
      }),
    );

    return [
      ...mainAppItems,
      ...miniplayerItems,
      ...fixedGlobalItems,
      ...optionalGlobalItems,
    ];
  }, [
    global,
    mainApp,
    miniplayer,
    globalLabels,
    mainAppLabels,
    miniplayerLabels,
    globalStatus,
    commitGlobalShortcut,
    setMainAppShortcut,
    setMiniplayerShortcut,
    resetShortcut,
    validateGlobalCandidate,
    validateMainAppCandidate,
    validateMiniplayerCandidate,
  ]);

  return allItems;
}

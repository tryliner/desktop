import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Album2Line,
  CheckLine,
  EyeCloseLine,
  EyeLine,
  PlaylistLine,
} from "@mingcute/react";
import { useTranslation } from "@/languages";
import type { ProfileModuleType } from "@/shared/api";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import { MIN_SAVED_ALBUMS } from "../../api/profileModules";
import AlbumPickerDialog from "./AlbumPickerDialog";
import PlaylistPickerDialog from "./PlaylistPickerDialog";

/** what the controls need from the owner's profile (see `useMyProfile`) */
export interface ModuleControlsSource {
  moduleInfo: (key: string) =>
    | {
        type: ProfileModuleType;
        settings: Record<string, unknown>;
        hidden: boolean;
        empty?: boolean;
      }
    | undefined;
  /** `show`: also move it out of the hidden section in the same save */
  updateSettings: (
    key: string,
    settings: Record<string, unknown>,
    show?: boolean,
  ) => void;
  toggleHidden: (key: string) => void;
  /** a module the owner tried to show before it was set up */
  setupRequest: string | null;
  clearSetupRequest: () => void;
  /** a picker closed: a module waiting for its setup where it was dropped goes back */
  cancelSetup?: () => void;
}

const RANGES = ["week", "month", "all"] as const;
const RANGED: ProfileModuleType[] = ["top_tracks", "top_artists"];

/** `show`: the module was being shown; the pick shows it too */
type Picker =
  | {
      kind: "playlists";
      key: string;
      selected: string[];
      show: boolean;
    }
  | {
      kind: "albums";
      key: string;
      selected: string[];
      show: boolean;
    };

/**
 * The owner's controls of each module card: the right-click menu (time range of the top lists,
 * the playlist and album pickers, hide or show) and the pickers' dialogs, which the caller renders
 * once. A module shown before it was set up opens its picker here, and the pick shows it.
 */
export function useModuleControls(source: ModuleControlsSource | null) {
  const { t } = useTranslation();
  const [picker, setPickerState] = useState<Picker | null>(null);
  // the last picker stays mounted after it closes, so its dialog can animate out; a new opening
  // remounts it (`opening`), so it starts fresh
  const [last, setLast] = useState<Picker | null>(null);
  const [opening, setOpening] = useState(0);
  const setPicker = useCallback((next: Picker | null) => {
    setPickerState(next);
    if (next) {
      setLast(next);
      setOpening((n) => n + 1);
    }
  }, []);
  // the pickers call onPick before onClose, so a pick has already placed its module by now
  const cancelSetup = source?.cancelSetup;
  const closePicker = useCallback(() => {
    setPickerState(null);
    cancelSetup?.();
  }, [cancelSetup]);

  const pickerOf = useCallback(
    (key: string, show: boolean): Picker | null => {
      const info = source?.moduleInfo(key);
      if (info?.type === "pinned_playlists") {
        const ids = info.settings.playlistIds;
        return {
          kind: "playlists",
          key,
          show,
          selected: Array.isArray(ids)
            ? ids.filter((id): id is string => typeof id === "string")
            : [],
        };
      }
      if (
        info &&
        (info.type === "saved" ||
          info.type === "saved_albums" ||
          (info.type as string) === "shelf")
      ) {
        const ids = info.settings.albumIds;
        return {
          kind: "albums",
          key,
          show,
          selected: Array.isArray(ids)
            ? ids.filter((id): id is string => typeof id === "string")
            : [],
        };
      }
      return null;
    },
    [source],
  );

  const openPicker = useCallback(
    (key: string) => {
      const next = pickerOf(key, false);
      return next ? () => setPicker(next) : undefined;
    },
    [pickerOf, setPicker],
  );

  // the owner tried to show a module that is not set up: its picker opens
  const request = source?.setupRequest ?? null;
  const clearRequest = source?.clearSetupRequest;
  useEffect(() => {
    if (!request) return;
    setPicker(pickerOf(request, true));
    clearRequest?.();
  }, [clearRequest, pickerOf, request, setPicker]);

  const cardMenu = useCallback(
    (key: string): DropdownMenuItem[] => {
      const info = source?.moduleInfo(key);
      if (!source || !info) return [];
      const items: DropdownMenuItem[] = [];
      const check = (on: boolean) =>
        on ? <CheckLine size={14} /> : <span className="size-[14px]" />;
      if (RANGED.includes(info.type)) {
        for (const range of RANGES) {
          items.push({
            id: `range-${range}`,
            label: t(`profile.menu.range_${range}`),
            icon: check(info.settings.range === range),
            active: info.settings.range === range,
            onClick: () => source.updateSettings(key, { range }),
          });
        }
      }
      const pick = openPicker(key);
      if (pick) {
        const isPlaylists = info.type === "pinned_playlists";
        items.push({
          id: isPlaylists ? "pick-playlists" : "pick-albums",
          label: isPlaylists
            ? t("profile.menu.pick_playlists")
            : t("profile.menu.pick_albums"),
          icon: isPlaylists ? (
            <PlaylistLine size={14} />
          ) : (
            <Album2Line size={14} />
          ),
          onClick: pick,
        });
      }
      if (!info.hidden || !info.empty) {
        items.push({
          id: "hide",
          label: info.hidden ? t("profile.menu.show") : t("profile.menu.hide"),
          icon: info.hidden ? (
            <EyeLine size={14} />
          ) : (
            <EyeCloseLine size={14} />
          ),
          onClick: () => source.toggleHidden(key),
        });
      }
      return items;
    },
    [openPicker, source, t],
  );

  let dialogs: ReactNode = null;
  const open = picker !== null;
  if (source && last?.kind === "playlists") {
    dialogs = (
      <PlaylistPickerDialog
        key={opening}
        open={open}
        selected={last.selected}
        onClose={closePicker}
        onPick={(playlistIds) =>
          source.updateSettings(
            last.key,
            { playlistIds },
            last.show && (playlistIds.length === 2 || playlistIds.length === 4),
          )
        }
      />
    );
  } else if (source && last?.kind === "albums") {
    dialogs = (
      <AlbumPickerDialog
        key={opening}
        open={open}
        selected={last.selected}
        onClose={closePicker}
        onPick={(albumIds) =>
          source.updateSettings(
            last.key,
            { albumIds },
            last.show && albumIds.length >= MIN_SAVED_ALBUMS,
          )
        }
      />
    );
  }

  return { cardMenu, onConfigure: openPicker, dialogs };
}

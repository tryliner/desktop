import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  CheckLine,
  EyeCloseLine,
  EyeLine,
  PlaylistLine,
  QuoteLeftLine,
} from "@mingcute/react";
import { useTranslation } from "@/languages";
import type { ProfileModuleType } from "@/shared/api";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import LyricPickerDialog from "./LyricPickerDialog";
import PlaylistPickerDialog from "./PlaylistPickerDialog";

/** what the controls need from the owner's profile (see `useMyProfile`) */
export interface ModuleControlsSource {
  moduleInfo: (key: string) =>
    | {
        type: ProfileModuleType;
        settings: Record<string, unknown>;
        hidden: boolean;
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
}

const RANGES = ["week", "month", "all"] as const;
const COUNTS = [5, 10] as const;
const RANGED: ProfileModuleType[] = ["top_tracks", "top_artists"];
const COUNTED: ProfileModuleType[] = [
  "top_tracks",
  "top_artists",
  "recent_tracks",
];

/** `show`: the module was being shown; the pick shows it too */
type Picker =
  | { kind: "lyric"; key: string; show: boolean }
  | { kind: "playlists"; key: string; selected: string[]; show: boolean };

/**
 * The owner's controls of each module card: the "⋯" menu (time range and length of the lists,
 * the lyric and playlist pickers, hide or show) and the pickers' dialogs, which the caller renders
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
  const closePicker = useCallback(() => setPickerState(null), []);

  const pickerOf = useCallback(
    (key: string, show: boolean): Picker | null => {
      const info = source?.moduleInfo(key);
      if (info?.type === "lyric_quote") return { kind: "lyric", key, show };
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
      if (COUNTED.includes(info.type)) {
        for (const limit of COUNTS) {
          items.push({
            id: `limit-${limit}`,
            label: t("profile.menu.show_count", { count: limit }),
            icon: check(info.settings.limit === limit),
            active: info.settings.limit === limit,
            onClick: () => source.updateSettings(key, { limit }),
          });
        }
      }
      const pick = openPicker(key);
      if (pick) {
        items.push({
          id: "pick",
          label:
            info.type === "lyric_quote"
              ? t("profile.menu.pick_line")
              : t("profile.menu.pick_playlists"),
          icon:
            info.type === "lyric_quote" ? (
              <QuoteLeftLine size={14} />
            ) : (
              <PlaylistLine size={14} />
            ),
          onClick: pick,
        });
      }
      items.push({
        id: "hide",
        label: info.hidden ? t("profile.menu.show") : t("profile.menu.hide"),
        icon: info.hidden ? <EyeLine size={14} /> : <EyeCloseLine size={14} />,
        onClick: () => source.toggleHidden(key),
      });
      return items;
    },
    [openPicker, source, t],
  );

  let dialogs: ReactNode = null;
  const open = picker !== null;
  if (source && last?.kind === "lyric") {
    dialogs = (
      <LyricPickerDialog
        key={opening}
        open={open}
        onClose={closePicker}
        onPick={({ trackId, line }) =>
          source.updateSettings(last.key, { trackId, line }, last.show)
        }
      />
    );
  } else if (source && last?.kind === "playlists") {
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
            last.show && playlistIds.length > 0,
          )
        }
      />
    );
  }

  return { cardMenu, onConfigure: openPicker, dialogs };
}

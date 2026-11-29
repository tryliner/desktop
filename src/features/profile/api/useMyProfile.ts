import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@/languages";
import {
  api,
  ApiError,
  type ProfileIdentityFields,
  type ProfileLayout,
  type ProfileLayoutModule,
} from "@/shared/api";
import { showToast } from "@/shared/ui";
import { MODULE_COLUMNS, type ModuleLayout } from "../lib/moduleLayout";
import type { ProfileFriends, ProfileModule } from "../model/types";
import {
  isModuleEmpty,
  isSetUp,
  layoutBody,
  layoutFromView,
  moduleFromApi,
} from "./profileModules";

/** loading the owner's profile: still loading, loaded, no profile api on this server, or failed */
export type ProfileLoadStatus = "loading" | "ready" | "unavailable" | "failed";

interface Editor {
  revision: number;
  stored: ProfileLayout<ProfileLayoutModule>;
}

/**
 * The signed-in owner's own profile from the api: the identity card fields, every module card as
 * the owner sees it (placeholders for the empty ones) and their layout. The profile holds every
 * module once; what is not shown sits in the hidden section. `saveLayout` writes the desktop
 * columns back on the editor's revision; saves run one at a time, the newest waiting one wins, and
 * a revision conflict (another device saved first) reloads everything. A module that needs setup
 * (a lyric line, pinned playlists) cannot leave the hidden section before: moving it out puts it
 * back and asks for its setup (`setupRequest`), and the setup then shows it in the same save. Also
 * retrying a card that could not be read. A card's menu changes its
 * settings or hides and shows it; those go with the next layout save.
 */
export function useMyProfile(userId: string | null, active: boolean) {
  const { t } = useTranslation();
  const [identity, setIdentity] = useState<ProfileIdentityFields | null>(null);
  const [friends, setFriends] = useState<ProfileFriends | undefined>();
  const [incomingRequests, setIncomingRequests] = useState(0);
  const [modules, setModules] = useState<ProfileModule[] | null>(null);
  const modulesRef = useRef(modules);
  modulesRef.current = modules;
  const [layout, setLayout] = useState<ModuleLayout | undefined>();
  // a module the owner tried to show before it was set up: its picker opens, then it shows
  const [setupRequest, setSetupRequest] = useState<string | null>(null);
  // a module dragged out of the hidden section before it was set up: it stays where it was
  // dropped (unsaved) while its picker is open, and the layout before the drop to go back to
  const awaitingSetup = useRef<{ key: string; before: ModuleLayout } | null>(
    null,
  );
  const editor = useRef<Editor | null>(null);
  const saving = useRef(false);
  const queued = useRef<ModuleLayout | null>(null);
  // every stored module by id, with its settings, for the card menus
  const [stored, setStored] = useState<Map<string, ProfileLayoutModule>>(
    () => new Map(),
  );
  // the settings the next layout save changes besides the order
  const pendingSettings = useRef(new Map<string, Record<string, unknown>>());
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const storedRef = useRef(stored);
  storedRef.current = stored;

  // where loading the profile stands: the server may not have the profile api at all
  const [status, setStatus] = useState<ProfileLoadStatus>("loading");
  const inFlight = useRef<Promise<void> | null>(null);

  const keepEditor = useCallback((next: Editor) => {
    editor.current = next;
    setStored(
      new Map(
        [...next.stored.columns.flat(), ...next.stored.hidden.flat()].map(
          (module) => [module.id, module],
        ),
      ),
    );
  }, []);

  const reload = useCallback(
    async (fresh = false): Promise<void> => {
      if (!userId) return;
      if (inFlight.current) {
        if (!fresh) return inFlight.current;
        await inFlight.current.catch(() => undefined);
        return reload(fresh);
      }
      const task = (async () => {
        try {
          const [view, mine] = await Promise.all([
            api.getProfile(userId),
            api.getMyProfile(),
          ]);
          keepEditor({ revision: mine.revision, stored: mine.layout });
          setIdentity(mine.identity);
          setIncomingRequests(mine.incomingFriendRequests ?? 0);
          setFriends(
            view.friends
              ? {
                  count: view.friends.count,
                  preview: view.friends.preview,
                }
              : undefined,
          );
          const cards = [
            ...(view.columns ?? []).flat(),
            ...(view.hidden ?? []).flat(),
          ];
          setModules(
            cards
              .filter(Boolean)
              .map((module) => moduleFromApi(module))
              .filter((m): m is ProfileModule => Boolean(m)),
          );
          setLayout(layoutFromView(view));
          setStatus("ready");
        } catch (error) {
          // a server without the profile api answers 404 for its routes; anything else may pass
          setStatus(
            error instanceof ApiError && error.status === 404
              ? "unavailable"
              : "failed",
          );
        } finally {
          inFlight.current = null;
        }
      })();
      inFlight.current = task;
      return task;
    },
    [keepEditor, userId],
  );

  useEffect(() => {
    if (active) void reload();
  }, [active, reload]);

  // the library changed while the profile is open: unsaving an album the saved releases module
  // showed empties and hides that module on the server (and moves the revision), so read it again
  useEffect(() => {
    if (!active) return;
    const refresh = () => void reload();
    window.addEventListener("library:changed", refresh);
    return () => window.removeEventListener("library:changed", refresh);
  }, [active, reload]);

  /** loads the profile again after it failed, showing the loading state meanwhile */
  const retryLoad = useCallback(() => {
    setStatus("loading");
    void reload();
  }, [reload]);

  // (these read refs only, so they never change)
  const cardOf = useCallback(
    (key: string) =>
      modulesRef.current?.find(
        (m) => m.id === key || (!m.id && m.kind === key),
      ),
    [],
  );
  // the modules the owner sets up in a picker (pinned playlists, saved releases)
  const pickerOf = useCallback((key: string) => {
    const module = storedRef.current.get(key);
    return module &&
      (module.type === "pinned_playlists" ||
        module.type === "saved" ||
        module.type === "saved_albums" ||
        (module.type as string) === "shelf")
      ? module
      : undefined;
  }, []);

  const flush = useCallback(async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      while (queued.current && editor.current) {
        const next = queued.current;
        queued.current = null;
        const { revision, stored: current } = editor.current;
        const settings = new Map(pendingSettings.current);
        pendingSettings.current.clear();
        try {
          const saved = await api.saveProfileLayout(
            layoutBody(next, current, revision, settings),
          );
          keepEditor({ revision: saved.revision, stored: saved.layout });
          // a module's data changed with its settings: read the cards again
          if (settings.size > 0) await reload(true);
        } catch (error) {
          queued.current = null;
          // the api would not show a picker module it found empty: ask for its setup instead
          // of a toast (the pick then shows it)
          const unset =
            error instanceof ApiError && error.code === "MODULE_NOT_SET_UP"
              ? next
                  .slice(0, MODULE_COLUMNS)
                  .flat()
                  .find((key) => pickerOf(key) && isModuleEmpty(cardOf(key)))
              : undefined;
          if (!unset) showToast(t(layoutErrorKey(error)), "error");
          await reload();
          if (unset) setSetupRequest(unset);
        }
      }
    } finally {
      saving.current = false;
    }
  }, [cardOf, keepEditor, pickerOf, reload, t]);

  /**
   * A picker module that cannot be shown yet: its settings are short, or (nothing newly picked)
   * its card came back empty, as when every album it held was unsaved before the server learnt
   * to forget them: the ids are still there, the albums are not, and the api refuses it.
   */
  const needsSetup = useCallback(
    (key: string) => {
      const module = pickerOf(key);
      if (!module) return false;
      const pending = pendingSettings.current.get(key);
      if (!isSetUp(module.type, { ...module.settings, ...pending }))
        return true;
      return !pending && isModuleEmpty(cardOf(key));
    },
    [cardOf, pickerOf],
  );

  /**
   * Saves new columns, unless they show a module that is not set up yet: a picker module then
   * waits where it was dropped while its setup is asked for; any other empty one snaps back.
   */
  const saveLayout = useCallback(
    (next: ModuleLayout) => {
      const previousShown = new Set(
        layoutRef.current?.slice(0, MODULE_COLUMNS).flat() ?? [],
      );
      const shown = next.slice(0, MODULE_COLUMNS).flat();
      const newlyShown = shown.filter((key) => !previousShown.has(key));
      const isConfigurableType = (type: string) =>
        type === "pinned_playlists" ||
        type === "saved" ||
        type === "saved_albums" ||
        type === "shelf";
      const unset = newlyShown.find((key) => {
        const module = storedRef.current.get(key);
        const pending = pendingSettings.current.get(key);
        const card = modulesRef.current?.find(
          (m) => m.id === key || (!m.id && m.kind === key),
        );
        if (module && isConfigurableType(module.type)) {
          if (pending) {
            return !isSetUp(module.type, { ...module.settings, ...pending });
          }
          return isModuleEmpty(card) || !isSetUp(module.type, module.settings);
        }
        return isModuleEmpty(card);
      });
      if (unset) {
        const before = layoutRef.current;
        if (before && needsSetup(unset)) {
          // it stays where it was dropped, unsaved, while its picker asks for the setup; the
          // pick saves it shown (updateSettings), closing the picker sends it back (cancelSetup)
          awaitingSetup.current = { key: unset, before };
          setLayout(next);
          setSetupRequest(unset);
          return;
        }
        // nothing to set it up with: a fresh copy, so the columns that follow the prop put it back
        setLayout((current) => current?.map((column) => [...column]));
        const module = storedRef.current.get(unset);
        const pending = pendingSettings.current.get(unset);
        const card = modulesRef.current?.find(
          (m) => m.id === unset || (!m.id && m.kind === unset),
        );
        if (
          module &&
          isConfigurableType(module.type) &&
          (isModuleEmpty(card) ||
            !isSetUp(module.type, { ...module.settings, ...pending }))
        ) {
          setSetupRequest(unset);
        }
        return;
      }
      setLayout(next);
      queued.current = next;
      void flush();
    },
    [flush, needsSetup],
  );

  /** reads one card again, for one that could not be read the first time */
  const retryModule = useCallback(
    async (moduleId: string) => {
      if (!userId) return;
      try {
        const card = await api.getProfileModule(userId, moduleId);
        setModules((prev) =>
          (prev ?? [])
            .map((module) =>
              module?.id === moduleId ? moduleFromApi(card) : module,
            )
            .filter((m): m is ProfileModule => Boolean(m)),
        );
      } catch {
        showToast(t("profile.module_unavailable"), "error");
      }
    },
    [t, userId],
  );

  /** a card's stored module and whether it is in the hidden section; undefined for one not saved yet */
  const moduleInfo = useCallback(
    (key: string) => {
      const module = stored.get(key);
      if (!module) return undefined;
      const hidden = (layout ?? [])
        .slice(MODULE_COLUMNS)
        .some((column) => column.includes(key));
      const card = modulesRef.current?.find(
        (m) => m.id === key || (!m.id && m.kind === key),
      );
      return {
        type: module.type,
        settings: module.settings,
        hidden,
        empty: isModuleEmpty(card),
      };
    },
    [layout, stored],
  );

  /**
   * Merges settings into a module and saves; the card reads its data again after the save. `show`
   * also moves it out of the hidden section in the same save (the setup of a module that asked).
   */
  const updateSettings = useCallback(
    (key: string, settings: Record<string, unknown>, show = false) => {
      let current = layoutRef.current;
      if (!current) return;
      pendingSettings.current.set(key, {
        ...pendingSettings.current.get(key),
        ...settings,
      });
      // the setup of a module waiting where it was dropped: shown, it saves there; a pick too
      // short to show it sends it back to the hidden section with the pick
      const waiting = awaitingSetup.current;
      if (waiting?.key === key) {
        awaitingSetup.current = null;
        if (!show) current = waiting.before;
      }
      const hidden = current
        .slice(MODULE_COLUMNS)
        .some((column) => column.includes(key));
      saveLayout(show && hidden ? (toggled(current, key) ?? current) : current);
    },
    [saveLayout],
  );

  /** moves a card to the hidden section of its column, or back to the profile */
  const toggleHidden = useCallback(
    (key: string) => {
      const current = layoutRef.current;
      const card = modulesRef.current?.find(
        (m) => m.id === key || (!m.id && m.kind === key),
      );
      const isHidden = (current ?? [])
        .slice(MODULE_COLUMNS)
        .some((column) => column.includes(key));
      const storedModule = storedRef.current.get(key);
      const configurable =
        storedModule &&
        (storedModule.type === "pinned_playlists" ||
          storedModule.type === "saved" ||
          storedModule.type === "saved_albums" ||
          (storedModule.type as string) === "shelf");
      if (isHidden && isModuleEmpty(card) && !configurable) {
        return;
      }
      const next = current && toggled(current, key);
      if (next) saveLayout(next);
    },
    [saveLayout],
  );

  /** the setup request was answered (picked, or the picker closed) */
  const clearSetupRequest = useCallback(() => setSetupRequest(null), []);

  /**
   * A picker closed. A module still waiting for its setup where it was dropped (nothing was
   * picked) goes back to where it was before the drop; the cards glide there.
   */
  const cancelSetup = useCallback(() => {
    const waiting = awaitingSetup.current;
    if (!waiting) return;
    awaitingSetup.current = null;
    setLayout(waiting.before.map((column) => [...column]));
  }, []);

  return {
    status,
    identity,
    friends,
    incomingRequests,
    modules,
    layout,
    setupRequest,
    clearSetupRequest,
    cancelSetup,
    saveLayout,
    retryModule,
    moduleInfo,
    updateSettings,
    toggleHidden,
    reload,
    retryLoad,
  };
}

/** the layout with the card moved to the same column of the other section (profile <-> hidden) */
function toggled(current: ModuleLayout, key: string): ModuleLayout | null {
  const from = current.findIndex((column) => column.includes(key));
  if (from < 0) return null;
  const to = (from + MODULE_COLUMNS) % (MODULE_COLUMNS * 2);
  const next = current.map((column) => column.filter((k) => k !== key));
  next[to] = [...(next[to] ?? []), key];
  return next;
}

/** the message of a failed layout save: what the api refused, or the generic one */
function layoutErrorKey(error: unknown): string {
  if (!(error instanceof ApiError)) return "profile.layout_save_failed";
  switch (error.code) {
    case "LAYOUT_REVISION_CONFLICT":
      return "profile.layout_conflict";
    case "LYRICS_NOT_FOUND":
      return "profile.layout_errors.lyrics_not_found";
    case "LYRIC_LINE_NOT_FOUND":
      return "profile.layout_errors.line_not_found";
    case "TRACK_NOT_FOUND":
      return "profile.layout_errors.track_not_found";
    case "PLAYLIST_PRIVATE":
      return "profile.layout_errors.playlist_private";
    case "MODULE_NOT_SET_UP":
      return "profile.layout_errors.not_set_up";
    default:
      return "profile.layout_save_failed";
  }
}

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@/languages";
import {
  api,
  ApiError,
  type ProfileIdentityFields,
  type ProfileLayout,
  type ProfileLayoutModule,
} from "@/shared/api";
import { onLibraryChanged } from "@/shared/cache/libraryCache";
import { useSync } from "@/shared/realtime/useSync";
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

export type ProfileLoadStatus = "loading" | "ready" | "unavailable" | "failed";

interface Editor {
  revision: number;
  stored: ProfileLayout<ProfileLayoutModule>;
}

export function useMyProfile(userId: string | null, active: boolean) {
  const { t } = useTranslation();
  const [identity, setIdentity] = useState<ProfileIdentityFields | null>(null);
  const [friends, setFriends] = useState<ProfileFriends | undefined>();
  const [incomingRequests, setIncomingRequests] = useState(0);
  const [modules, setModules] = useState<ProfileModule[] | null>(null);
  const modulesRef = useRef(modules);
  modulesRef.current = modules;
  const [layout, setLayout] = useState<ModuleLayout | undefined>();
  const [setupRequest, setSetupRequest] = useState<string | null>(null);
  const awaitingSetup = useRef<{ key: string; before: ModuleLayout } | null>(
    null,
  );
  const editor = useRef<Editor | null>(null);
  const saving = useRef(false);
  const queued = useRef<ModuleLayout | null>(null);
  const [stored, setStored] = useState<Map<string, ProfileLayoutModule>>(
    () => new Map(),
  );
  const pendingSettings = useRef(new Map<string, Record<string, unknown>>());
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const storedRef = useRef(stored);
  storedRef.current = stored;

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
          const failure =
            error instanceof ApiError && error.status === 404
              ? "unavailable"
              : "failed";
          setStatus((current) => (current === "ready" ? current : failure));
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

  useEffect(() => {
    if (!active) return;
    return onLibraryChanged(() => void reload());
  }, [active, reload]);

  const refresh = () => (active ? reload(true) : undefined);
  useSync("profile", refresh);
  useSync("friends", refresh);
  useSync("playlists", refresh);
  useSync("saved", refresh);

  const retryLoad = useCallback(() => {
    setStatus("loading");
    void reload();
  }, [reload]);

  const cardOf = useCallback(
    (key: string) =>
      modulesRef.current?.find(
        (m) => m.id === key || (!m.id && m.kind === key),
      ),
    [],
  );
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
          if (settings.size > 0) await reload(true);
        } catch (error) {
          queued.current = null;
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
          awaitingSetup.current = { key: unset, before };
          setLayout(next);
          setSetupRequest(unset);
          return;
        }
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

  const updateSettings = useCallback(
    (key: string, settings: Record<string, unknown>, show = false) => {
      let current = layoutRef.current;
      if (!current) return;
      pendingSettings.current.set(key, {
        ...pendingSettings.current.get(key),
        ...settings,
      });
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

  const clearSetupRequest = useCallback(() => setSetupRequest(null), []);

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

function toggled(current: ModuleLayout, key: string): ModuleLayout | null {
  const from = current.findIndex((column) => column.includes(key));
  if (from < 0) return null;
  const to = (from + MODULE_COLUMNS) % (MODULE_COLUMNS * 2);
  const next = current.map((column) => column.filter((k) => k !== key));
  next[to] = [...(next[to] ?? []), key];
  return next;
}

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

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@/languages";
import {
  api,
  ApiError,
  type ApiProfileModule,
  type ProfileActivitySettings,
  type ProfileIdentityFields,
  type ProfileLayout,
  type ProfileLayoutModule,
  type ProfileModuleInfo,
  type ProfileModuleType,
} from "@/shared/api";
import { showToast } from "@/shared/ui";
import { MODULE_COLUMNS, type ModuleLayout } from "../lib/moduleLayout";
import type { ProfileModule } from "../model/types";
import {
  isNewModuleKey,
  layoutBody,
  layoutFromView,
  moduleFromApi,
  newModuleKey,
} from "./profileModules";

/** loading the owner's profile: still loading, loaded, no profile api on this server, or failed */
export type ProfileLoadStatus = "loading" | "ready" | "unavailable" | "failed";

interface Editor {
  revision: number;
  stored: ProfileLayout<ProfileLayoutModule>;
}

/**
 * The signed-in owner's own profile from the api: the identity card fields, every module card as
 * the owner sees it (placeholders for the empty ones) and their layout. `saveLayout` writes the
 * desktop columns back on the editor's revision; saves run one at a time, the newest waiting one
 * wins, and a revision conflict (another device saved first) reloads everything. Also the
 * activity settings, retrying a card that could not be read, and adding a module from the
 * catalogue: it shows at once from the previews and gets its id from the save. A card's menu
 * changes its settings, hides or shows it, or removes it; those go with the next layout save.
 */
export function useMyProfile(userId: string | null, active: boolean) {
  const { t } = useTranslation();
  const [identity, setIdentity] = useState<ProfileIdentityFields | null>(null);
  const [modules, setModules] = useState<ProfileModule[] | null>(null);
  const [layout, setLayout] = useState<ModuleLayout | undefined>();
  // the api type of every card on the profile, by key, to count what can still be added
  const [types, setTypes] = useState<Map<string, ProfileModuleType>>(
    () => new Map(),
  );
  const [activity, setActivity] = useState<ProfileActivitySettings | null>(
    null,
  );
  const [catalogue, setCatalogue] = useState<ProfileModuleInfo[]>([]);
  const previews = useRef(new Map<ProfileModuleType, ApiProfileModule>());
  const added = useRef(0);
  const editor = useRef<Editor | null>(null);
  const saving = useRef(false);
  const queued = useRef<ModuleLayout | null>(null);
  // every stored module by id, with its settings, for the card menus
  const [stored, setStored] = useState<Map<string, ProfileLayoutModule>>(
    () => new Map(),
  );
  // what the next layout save changes besides the order
  const pendingSettings = useRef(new Map<string, Record<string, unknown>>());
  const pendingRemoved = useRef(new Set<string>());
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  // where loading the profile stands: the server may not have the profile api at all
  const [status, setStatus] = useState<ProfileLoadStatus>("loading");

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

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const [view, mine] = await Promise.all([
        api.getProfile(userId),
        api.getMyProfile(),
      ]);
      keepEditor({ revision: mine.revision, stored: mine.layout });
      setIdentity(mine.identity);
      setActivity(mine.activity);
      const cards = [...view.columns.flat(), ...(view.hidden ?? []).flat()];
      // the owner's own view: taste match is always empty there, no viewer avatar needed
      setModules(
        cards.map((module) =>
          moduleFromApi(module, { ownerAvatarUrl: view.user.avatarUrl }),
        ),
      );
      setLayout(layoutFromView(view));
      setTypes(new Map(cards.map((card) => [card.id, card.type])));
      setStatus("ready");
    } catch (error) {
      // a server without the profile api answers 404 for its routes; anything else may pass
      setStatus(
        error instanceof ApiError && error.status === 404
          ? "unavailable"
          : "failed",
      );
    }
  }, [keepEditor, userId]);

  useEffect(() => {
    if (active) void reload();
  }, [active, reload]);

  /** loads the profile again after it failed, showing the loading state meanwhile */
  const retryLoad = useCallback(() => {
    setStatus("loading");
    void reload();
  }, [reload]);

  const flush = useCallback(async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      while (queued.current && editor.current) {
        const next = queued.current;
        queued.current = null;
        const { revision, stored: current } = editor.current;
        const settings = new Map(pendingSettings.current);
        const removed = new Set(pendingRemoved.current);
        pendingSettings.current.clear();
        pendingRemoved.current.clear();
        try {
          const saved = await api.saveProfileLayout(
            layoutBody(next, current, revision, { settings, removed }),
          );
          keepEditor({ revision: saved.revision, stored: saved.layout });
          // a new module got its id, or a module's data changed with its settings: read again
          if (next.flat().some(isNewModuleKey) || settings.size > 0) {
            await reload();
          }
        } catch (error) {
          queued.current = null;
          showToast(t(layoutErrorKey(error)), "error");
          await reload();
        }
      }
    } finally {
      saving.current = false;
    }
  }, [keepEditor, reload, t]);

  const saveLayout = useCallback(
    (next: ModuleLayout) => {
      setLayout(next);
      queued.current = next;
      void flush();
    },
    [flush],
  );

  // the catalogue and the previews, for adding modules; read once the profile is open
  useEffect(() => {
    if (!active || !userId) return;
    Promise.all([api.getProfileModules(), api.getProfilePreviews()])
      .then(([info, cards]) => {
        setCatalogue(info.items);
        previews.current = new Map(
          cards.items.map((card) => [card.type, card]),
        );
      })
      .catch(() => {
        // no catalogue: nothing to add this time
      });
  }, [active, userId]);

  /** every module type the profile can hold one more of */
  const addable = catalogue.filter((info) => {
    const placed = (layout ?? [])
      .flat()
      .filter((key) => types.get(key) === info.type).length;
    return placed < info.maxInstances;
  });

  /** adds a module at the bottom of the first hidden column, shown from its preview, and saves */
  const addModule = useCallback(
    (type: ProfileModuleType) => {
      if (!layout) return;
      added.current += 1;
      const key = newModuleKey(type, added.current);
      const preview = previews.current.get(type);
      const card = preview
        ? { ...moduleFromApi(preview), id: key }
        : {
            id: key,
            kind: "placeholder" as const,
            type,
            state: "empty" as const,
          };
      setModules((prev) => [...(prev ?? []), card]);
      setTypes((prev) => new Map(prev).set(key, type));
      const next = layout.map((column) => [...column]);
      next[2] = [...(next[2] ?? []), key];
      saveLayout(next);
    },
    [layout, saveLayout],
  );

  /** reads one card again, for one that could not be read the first time */
  const retryModule = useCallback(
    async (moduleId: string) => {
      if (!userId) return;
      try {
        const card = await api.getProfileModule(userId, moduleId);
        setModules((prev) =>
          (prev ?? []).map((module) =>
            module.id === moduleId ? moduleFromApi(card) : module,
          ),
        );
      } catch {
        showToast(t("profile.module_unavailable"), "error");
      }
    },
    [t, userId],
  );

  /** saves the activity settings, showing them at once and putting them back if the save fails */
  const saveActivity = useCallback(
    async (next: ProfileActivitySettings) => {
      const previous = activity;
      setActivity(next);
      try {
        const saved = await api.saveProfileActivity(next);
        setActivity(saved.activity);
      } catch {
        setActivity(previous);
        showToast(t("profile.edit.errors.activity_failed"), "error");
      }
    },
    [activity, t],
  );

  /** a card's stored module and whether it is in the hidden section; undefined for one not saved yet */
  const moduleInfo = useCallback(
    (key: string) => {
      const module = stored.get(key);
      if (!module) return undefined;
      const hidden = (layout ?? [])
        .slice(MODULE_COLUMNS)
        .some((column) => column.includes(key));
      return { type: module.type, settings: module.settings, hidden };
    },
    [layout, stored],
  );

  /** merges settings into a module and saves; the card reads its data again after the save */
  const updateSettings = useCallback(
    (key: string, settings: Record<string, unknown>) => {
      const current = layoutRef.current;
      if (!current) return;
      pendingSettings.current.set(key, {
        ...pendingSettings.current.get(key),
        ...settings,
      });
      saveLayout(current);
    },
    [saveLayout],
  );

  /** moves a card to the hidden section of its column, or back to the profile */
  const toggleHidden = useCallback(
    (key: string) => {
      const current = layoutRef.current;
      if (!current) return;
      const from = current.findIndex((column) => column.includes(key));
      if (from < 0) return;
      const to = (from + MODULE_COLUMNS) % (MODULE_COLUMNS * 2);
      const next = current.map((column) => column.filter((k) => k !== key));
      next[to] = [...(next[to] ?? []), key];
      saveLayout(next);
    },
    [saveLayout],
  );

  /** removes a module from the profile for good (it can be added again from the catalogue) */
  const removeModule = useCallback(
    (key: string) => {
      const current = layoutRef.current;
      if (!current) return;
      if (!isNewModuleKey(key)) pendingRemoved.current.add(key);
      setModules((prev) => (prev ?? []).filter((module) => module.id !== key));
      saveLayout(current.map((column) => column.filter((k) => k !== key)));
    },
    [saveLayout],
  );

  return {
    status,
    identity,
    modules,
    layout,
    activity,
    addable,
    saveLayout,
    addModule,
    retryModule,
    saveActivity,
    moduleInfo,
    updateSettings,
    toggleHidden,
    removeModule,
    reload,
    retryLoad,
  };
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
    case "PLAN_LIMIT_REACHED":
      return "profile.layout_errors.limit";
    default:
      return "profile.layout_save_failed";
  }
}

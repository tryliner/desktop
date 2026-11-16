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
import type { ModuleLayout } from "../lib/moduleLayout";
import type { ProfileModule } from "../model/types";
import { layoutBody, layoutFromView, moduleFromApi } from "./profileModules";

interface Editor {
  revision: number;
  stored: ProfileLayout<ProfileLayoutModule>;
}

/**
 * The signed-in owner's own profile from the api: the identity card fields, every module card as
 * the owner sees it (placeholders for the empty ones) and their layout. `saveLayout` writes the
 * desktop columns back on the editor's revision; saves run one at a time, the newest waiting one
 * wins, and a revision conflict (another device saved first) reloads everything.
 */
export function useMyProfile(userId: string | null, active: boolean) {
  const { t } = useTranslation();
  const [identity, setIdentity] = useState<ProfileIdentityFields | null>(null);
  const [modules, setModules] = useState<ProfileModule[] | null>(null);
  const [layout, setLayout] = useState<ModuleLayout | undefined>();
  const editor = useRef<Editor | null>(null);
  const saving = useRef(false);
  const queued = useRef<ModuleLayout | null>(null);

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const [view, mine] = await Promise.all([
        api.getProfile(userId),
        api.getMyProfile(),
      ]);
      editor.current = { revision: mine.revision, stored: mine.layout };
      setIdentity(mine.identity);
      const cards = [...view.columns.flat(), ...(view.hidden ?? []).flat()];
      // the owner's own view: taste match is always empty there, no viewer avatar needed
      setModules(
        cards.map((module) =>
          moduleFromApi(module, { ownerAvatarUrl: view.user.avatarUrl }),
        ),
      );
      setLayout(layoutFromView(view));
    } catch {
      // the card keeps what it showed; the next open tries again
    }
  }, [userId]);

  useEffect(() => {
    if (active) void reload();
  }, [active, reload]);

  const flush = useCallback(async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      while (queued.current && editor.current) {
        const next = queued.current;
        queued.current = null;
        const { revision, stored } = editor.current;
        try {
          const saved = await api.saveProfileLayout(
            layoutBody(next, stored, revision),
          );
          editor.current = { revision: saved.revision, stored: saved.layout };
        } catch (error) {
          queued.current = null;
          const conflict =
            error instanceof ApiError &&
            error.code === "LAYOUT_REVISION_CONFLICT";
          showToast(
            t(
              conflict
                ? "profile.layout_conflict"
                : "profile.layout_save_failed",
            ),
            "error",
          );
          await reload();
        }
      }
    } finally {
      saving.current = false;
    }
  }, [reload, t]);

  const saveLayout = useCallback(
    (next: ModuleLayout) => {
      setLayout(next);
      queued.current = next;
      void flush();
    },
    [flush],
  );

  return { identity, modules, layout, saveLayout, reload };
}

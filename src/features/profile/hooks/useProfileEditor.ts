import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "@/shared/api";
import {
  freshFor,
  revalidateResource,
  useCachedResource,
} from "@/shared/cache/useCachedResource";
import type {
  MyProfileData,
  ProfileModule,
  ProfileModuleInfo,
} from "../model/modules";
import { useAuthStore } from "@/features/auth/store/authStore";
import { draftFrom, layoutBody, sameDraft } from "../lib/draft";
import { pack, placeAt, resized } from "../lib/grid";
import { PROFILE_CACHE_PREFIX, profileSource } from "../lib/profileSource";
import type { DraftCard, ModuleType, ModuleVisibility } from "../model/types";

const FRESH = { isFresh: freshFor(30_000) };
const IDLE_KEY = `${PROFILE_CACHE_PREFIX}:editor:idle`;
const idle = () => Promise.resolve(null);

export type SaveOutcome = "saved" | "conflict" | "failed";

export interface CardChange {
  visibility?: ModuleVisibility;
  settings?: Record<string, unknown>;
}

interface Base {
  revision: number;
  saved: DraftCard[];
}

function baseOf(mine: MyProfileData): Base {
  return { revision: mine.revision, saved: draftFrom(mine.modules) };
}

function useEditorResource<T>(
  warm: boolean,
  key: string,
  load: () => Promise<T>,
): T | undefined {
  const { data } = useCachedResource<T | null>(
    warm ? key : IDLE_KEY,
    warm ? load : idle,
    FRESH,
  );
  return warm && data ? data : undefined;
}

export function useProfileEditor(warm: boolean, active: boolean) {
  const userId = useAuthStore((state) => state.user?.id ?? "signed-out");
  const keys = useMemo(
    () => ({
      mine: `${PROFILE_CACHE_PREFIX}:editor:mine:${userId}`,
      previews: `${PROFILE_CACHE_PREFIX}:editor:previews:${userId}`,
      catalogue: `${PROFILE_CACHE_PREFIX}:editor:catalogue`,
    }),
    [userId],
  );

  const mine = useEditorResource(warm, keys.mine, profileSource.getMyProfile);
  const catalogueAnswer = useEditorResource(
    warm,
    keys.catalogue,
    profileSource.getProfileModuleCatalogue,
  );
  const previewsAnswer = useEditorResource(
    warm,
    keys.previews,
    profileSource.getProfilePreviews,
  );

  const [base, setBase] = useState<Base | null>(null);
  const [draft, setDraft] = useState<DraftCard[]>([]);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const baseRef = useRef(base);
  baseRef.current = base;

  useEffect(() => {
    if (!active) {
      setBase(null);
      setFocusedKey(null);
      setError(null);
      return;
    }
    Promise.all([
      revalidateResource(keys.mine, profileSource.getMyProfile, {
        force: true,
      }),
      revalidateResource(keys.previews, profileSource.getProfilePreviews, {
        force: true,
      }),
      revalidateResource(
        keys.catalogue,
        profileSource.getProfileModuleCatalogue,
      ),
    ]).catch((err: unknown) => setError(err));
  }, [active, keys]);

  useEffect(() => {
    if (!active || !mine) return;
    const current = baseRef.current;
    const untouched = !current || sameDraft(draftRef.current, current.saved);
    if (!untouched || current?.revision === mine.revision) return;
    const next = baseOf(mine);
    setBase(next);
    setDraft(next.saved);
  }, [active, mine]);

  const catalogue: ProfileModuleInfo[] = catalogueAnswer?.items ?? [];
  const previews: ProfileModule[] = previewsAnswer?.items ?? [];
  const cachedBase = useMemo(
    () => (active && !base && mine ? baseOf(mine) : null),
    [active, base, mine],
  );
  const shownBase = base ?? cachedBase;
  const shownDraft = base ? draft : (cachedBase?.saved ?? []);
  const ready = shownBase !== null && catalogue.length > 0;
  const dirty = base !== null && !sameDraft(draft, base.saved);

  const infoOf = useCallback(
    (type: ModuleType) => catalogue.find((info) => info.type === type),
    [catalogue],
  );

  const place = useCallback((card: DraftCard, x: number, y: number) => {
    setDraft((cards) => placeAt(cards, card, x, y));
  }, []);

  const resize = useCallback((key: string, w: number, h: number) => {
    setDraft((cards) => resized(cards, key, w, h));
  }, []);

  const remove = useCallback((key: string) => {
    setDraft((cards) => pack(cards.filter((card) => card.key !== key)));
    setFocusedKey((current) => (current === key ? null : current));
  }, []);

  const change = useCallback((key: string, next: CardChange) => {
    setDraft((cards) =>
      cards.map((card) =>
        card.key === key
          ? {
              ...card,
              visibility: next.visibility ?? card.visibility,
              settings: { ...card.settings, ...next.settings },
            }
          : card,
      ),
    );
  }, []);

  const discard = useCallback(() => {
    if (base) setDraft(base.saved);
    setFocusedKey(null);
  }, [base]);

  const adopt = useCallback(
    (answer: MyProfileData) => {
      const next = baseOf(answer);
      setBase(next);
      setDraft(next.saved);
      setFocusedKey(null);
      void revalidateResource(keys.mine, () => Promise.resolve(answer), {
        force: true,
      });
    },
    [keys],
  );

  const save = useCallback(async (): Promise<SaveOutcome> => {
    if (!base) return "failed";
    setSaving(true);
    setError(null);
    try {
      adopt(
        await profileSource.saveProfileLayout(layoutBody(base.revision, draft)),
      );
      void revalidateResource(keys.previews, profileSource.getProfilePreviews, {
        force: true,
      });
      return "saved";
    } catch (err) {
      setError(err);
      if (err instanceof ApiError && err.code === "LAYOUT_REVISION_CONFLICT") {
        adopt(await profileSource.getMyProfile());
        return "conflict";
      }
      return "failed";
    } finally {
      setSaving(false);
    }
  }, [base, draft, adopt, keys]);

  return {
    ready,
    catalogue,
    previews,
    draft: shownDraft,
    dirty,
    saving,
    error,
    focusedKey,
    focus: setFocusedKey,
    infoOf,
    place,
    resize,
    remove,
    change,
    discard,
    save,
  };
}

export type ProfileEditor = ReturnType<typeof useProfileEditor>;

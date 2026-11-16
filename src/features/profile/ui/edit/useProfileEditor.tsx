import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "@/languages";
import { showToast } from "@/shared/ui";
import { useUsernameAvailability } from "@/features/auth";
import {
  applyDraft,
  draftChanges,
  draftFromProfile,
  isDraftDirty,
  validateDraft,
  type ProfileDraft,
} from "../../model/profileDraft";
import type { ProfileCard } from "../../model/types";
import {
  profileSaveErrorKey,
  type ProfileImageFiles,
} from "../../api/saveMyProfile";

/** the largest file each image may be on any plan; the api checks the caller's own plan */
const IMAGE_MAX_BYTES = {
  avatarUrl: 16 * 1024 * 1024,
  bannerUrl: 32 * 1024 * 1024,
} as const;

/**
 * Saves the editor; throw to keep it open. `files` are the picked images behind the draft's
 * blob urls, for the fields that changed to one.
 */
export type ProfileSaveHandler = (
  changes: Partial<ProfileDraft>,
  draft: ProfileDraft,
  files: ProfileImageFiles,
) => Promise<void> | void;

interface ProfileEditorOptions {
  /** the banner needs Plus: picking one only explains why */
  bannerLocked?: boolean;
}

type ImageTarget = "avatarUrl" | "bannerUrl";

/**
 * Draft state behind the edit panel. Picked images live as blob urls until the
 * editor closes; the caller decides how to upload them on save.
 */
export function useProfileEditor(
  profile: ProfileCard,
  onSave: ProfileSaveHandler | undefined,
  { bannerLocked = false }: ProfileEditorOptions = {},
) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [initial, setInitial] = useState<ProfileDraft | null>(null);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [saving, setSaving] = useState(false);
  // blob url of each picked image -> the file itself, uploaded on save
  const blobUrls = useRef(new Map<string, File>());
  const inputRef = useRef<HTMLInputElement>(null);
  const targetRef = useRef<ImageTarget>("avatarUrl");

  const revokeBlobs = useCallback((keep: (string | null)[] = []) => {
    for (const url of blobUrls.current.keys()) {
      if (keep.includes(url)) continue;
      URL.revokeObjectURL(url);
      blobUrls.current.delete(url);
    }
  }, []);

  useEffect(() => () => revokeBlobs(), [revokeBlobs]);

  const start = useCallback(() => {
    const next = draftFromProfile(profile);
    setInitial(next);
    setDraft(next);
    setEditing(true);
  }, [profile]);

  const cancel = useCallback(() => {
    if (saving) return;
    setEditing(false);
    setDraft(null);
    setInitial(null);
    revokeBlobs();
  }, [revokeBlobs, saving]);

  const change = useCallback((patch: Partial<ProfileDraft>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      for (const key of ["avatarUrl", "bannerUrl"] as const) {
        const old = prev[key];
        if (
          key in patch &&
          old &&
          old !== patch[key] &&
          blobUrls.current.has(old)
        ) {
          URL.revokeObjectURL(old);
          blobUrls.current.delete(old);
        }
      }
      return { ...prev, ...patch };
    });
  }, []);

  const pickImage = useCallback((target: ImageTarget) => {
    targetRef.current = target;
    inputRef.current?.click();
  }, []);

  const onFile = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        showToast(t("profile.edit.image_type"), "error");
        return;
      }
      if (file.size > IMAGE_MAX_BYTES[targetRef.current]) {
        showToast(t("profile.edit.image_too_big"), "error", {
          description: file.name,
        });
        return;
      }
      const url = URL.createObjectURL(file);
      blobUrls.current.set(url, file);
      change({ [targetRef.current]: url });
    },
    [change, t],
  );

  const usernameChanged =
    !!draft && !!initial && draft.username.trim() !== initial.username;
  const usernameStatus = useUsernameAvailability(
    draft?.username ?? "",
    editing && usernameChanged,
  );
  const errors = useMemo(() => (draft ? validateDraft(draft) : []), [draft]);
  const dirty = !!draft && !!initial && isDraftDirty(initial, draft);
  const canSave =
    dirty &&
    errors.length === 0 &&
    !saving &&
    (!usernameChanged ||
      (usernameStatus !== "taken" && usernameStatus !== "checking"));

  const save = useCallback(async () => {
    if (!draft || !initial || !canSave) return;
    setSaving(true);
    try {
      const changes = draftChanges(initial, draft);
      const files: ProfileImageFiles = {};
      for (const key of ["avatarUrl", "bannerUrl"] as const) {
        const url = changes[key];
        const file = url ? blobUrls.current.get(url) : undefined;
        if (file) files[key] = file;
      }
      await onSave?.(changes, draft, files);
      revokeBlobs([draft.avatarUrl, draft.bannerUrl]);
      // the saved images now belong to the caller, not to this editor session
      blobUrls.current.clear();
      setEditing(false);
      setDraft(null);
      setInitial(null);
    } catch (error) {
      showToast(
        t(`profile.edit.errors.${profileSaveErrorKey(error)}`),
        "error",
      );
    } finally {
      setSaving(false);
    }
  }, [canSave, draft, initial, onSave, revokeBlobs, t]);

  const preview = useMemo(
    () => (draft ? applyDraft(profile, draft) : profile),
    [draft, profile],
  );

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept="image/png,image/jpeg,image/webp,image/gif"
      hidden
      onChange={(event) => {
        onFile(event.target.files?.[0]);
        event.target.value = "";
      }}
    />
  );

  return {
    editing,
    draft,
    preview,
    errors,
    usernameStatus: usernameChanged ? usernameStatus : "idle",
    saving,
    canSave,
    start,
    cancel,
    change,
    save,
    pickAvatar: () => pickImage("avatarUrl"),
    pickBanner: () => {
      if (bannerLocked) showToast(t("profile.edit.banner_plus"), "info");
      else pickImage("bannerUrl");
    },
    bannerLocked,
    fileInput,
  } as const;
}

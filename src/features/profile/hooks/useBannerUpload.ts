import { useCallback, useState } from "react";
import { useTranslation } from "@/languages";
import { resolveApiErrorMessage } from "@/shared/api";
import { showToast } from "@/shared/ui";
import { profileSource } from "../lib/profileSource";

const IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

function isImageType(type: string): boolean {
  return (IMAGE_TYPES as readonly string[]).includes(type);
}

export function useBannerUpload(onChanged: () => void) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true);
      try {
        await action();
        onChanged();
      } catch (err) {
        showToast(
          resolveApiErrorMessage(err, t, "profile.banner_failed"),
          "error",
        );
      } finally {
        setBusy(false);
      }
    },
    [onChanged, t],
  );

  const upload = useCallback(
    async (file: File) => {
      if (!isImageType(file.type)) {
        showToast(t("profile.banner_type"), "error");
        return;
      }
      await run(() => profileSource.uploadBanner(file));
    },
    [run, t],
  );

  const remove = useCallback(
    () => run(() => profileSource.removeBanner()),
    [run],
  );

  return { busy, upload, remove };
}

import { useState } from "react";
import { useTranslation } from "@/languages";
import type { ProfilePlaceholderType } from "../../model/types";
import { ModuleCard } from "./ModuleCard";

/** the card title of each api module type, as its full card shows it */
export const MODULE_TITLE_KEY: Record<ProfilePlaceholderType, string> = {
  top_tracks: "profile.top_tracks",
  top_artists: "profile.top_artists",
  on_repeat: "profile.on_repeat_week",
  recent_tracks: "profile.recent",
  pinned_playlists: "profile.pinned_title",
  taste_match: "profile.taste_match",
  monthly_recap: "profile.recap_title",
  shelf: "profile.shelf_title",
  lyric_quote: "profile.lyric_title",
};

interface PlaceholderModuleProps {
  type: ProfilePlaceholderType;
  state: "empty" | "unavailable";
  /** reads the card again; offered when it could not be read */
  onRetry?: () => Promise<void> | void;
}

/**
 * A module the owner placed that has no data to show: nothing yet (no plays, nothing picked) or
 * it could not be read this time, with a retry. Visitors never get these cards.
 */
export function PlaceholderModule({
  type,
  state,
  onRetry,
}: PlaceholderModuleProps) {
  const { t } = useTranslation();
  const [retrying, setRetrying] = useState(false);

  return (
    <ModuleCard
      title={t(MODULE_TITLE_KEY[type])}
      action={
        state === "unavailable" && onRetry ? (
          <button
            type="button"
            disabled={retrying}
            // a press on the card would start a drag in the editor
            onPointerDown={(event) => event.stopPropagation()}
            onClick={async () => {
              setRetrying(true);
              try {
                await onRetry();
              } finally {
                setRetrying(false);
              }
            }}
            className="flex h-7 shrink-0 cursor-pointer items-center rounded-control border-0 bg-fill-hover px-2.5 text-body font-[500] text-text-secondary transition-colors duration-150 hover:bg-fill-strong hover:text-text-primary active:scale-[0.97] disabled:cursor-default disabled:opacity-50"
          >
            {t("profile.retry")}
          </button>
        ) : null
      }
    >
      <p className="m-0 py-3 text-body text-text-tertiary">
        {state === "empty"
          ? t("profile.module_empty")
          : t("profile.module_unavailable")}
      </p>
    </ModuleCard>
  );
}

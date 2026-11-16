import { useTranslation } from "@/languages";
import type { ProfilePlaceholderType } from "../../model/types";
import { ModuleCard } from "./ModuleCard";

/** the card title of each api module type, as its full card shows it */
const TITLE_KEY: Record<ProfilePlaceholderType, string> = {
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
}

/**
 * A module the owner placed that has no data to show: nothing yet (no plays, nothing picked) or
 * it could not be read this time. Visitors never get these cards.
 */
export function PlaceholderModule({ type, state }: PlaceholderModuleProps) {
  const { t } = useTranslation();

  return (
    <ModuleCard title={t(TITLE_KEY[type])}>
      <p className="m-0 py-3 text-body text-text-tertiary">
        {state === "empty"
          ? t("profile.module_empty")
          : t("profile.module_unavailable")}
      </p>
    </ModuleCard>
  );
}

import { useState, useEffect } from "react";
import { useTranslation } from "@/languages";
import {
  useDiscordSettingsStore,
  type DiscordStatusDisplayType,
} from "@/features/discord";
import { ToggleSwitch, MenuSelect } from "@/shared/ui";
import { SettingRow, SettingSection } from "../controls";
import { DiscordAppRow } from "./DiscordAppRow";

export function DiscordTab({ searchQuery }: { searchQuery?: string }) {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);

  const enabled = useDiscordSettingsStore((s) => s.enabled);

  const statusDisplayType = useDiscordSettingsStore((s) => s.statusDisplayType);
  const setStatusDisplayType = useDiscordSettingsStore(
    (s) => s.setStatusDisplayType,
  );

  const showTime = useDiscordSettingsStore((s) => s.showTime);
  const setShowTime = useDiscordSettingsStore((s) => s.setShowTime);

  const showArtwork = useDiscordSettingsStore((s) => s.showArtwork);
  const setShowArtwork = useDiscordSettingsStore((s) => s.setShowArtwork);

  const showArtistSmallImage = useDiscordSettingsStore(
    (s) => s.showArtistSmallImage,
  );
  const setShowArtistSmallImage = useDiscordSettingsStore(
    (s) => s.setShowArtistSmallImage,
  );

  const showPaused = useDiscordSettingsStore((s) => s.showPaused);
  const setShowPaused = useDiscordSettingsStore((s) => s.setShowPaused);

  const showButton = useDiscordSettingsStore((s) => s.showButton);
  const setShowButton = useDiscordSettingsStore((s) => s.setShowButton);

  const showDownloadButton = useDiscordSettingsStore(
    (s) => s.showDownloadButton,
  );
  const setShowDownloadButton = useDiscordSettingsStore(
    (s) => s.setShowDownloadButton,
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="flex flex-col gap-[28px]">
      <div className="flex flex-col gap-[8px]">
        <SettingSection>
          <DiscordAppRow searchQuery={searchQuery} />
        </SettingSection>
        {!searchQuery?.trim() ? (
          <p className="m-0 px-[2px] text-caption leading-[17px] text-text-tertiary">
            {t("settings.discord.link.note_account")}
          </p>
        ) : null}
      </div>

      {/* Display Options */}
      <SettingSection
        label={t("settings.discord.section_display") || "Display"}
      >
        {/* Status Line Format */}
        <SettingRow
          title={t("settings.discord.status_display.title") || "Status line"}
          description={
            t("settings.discord.status_display.description") ||
            "Choose what appears in Discord's 'Listening to...' status header."
          }
          explained
          titleKey="settings.discord.status_display.title"
          descKey="settings.discord.status_display.description"
          searchQuery={searchQuery}
          control={
            mounted ? (
              <MenuSelect<DiscordStatusDisplayType>
                aria-label={
                  t("settings.discord.status_display.title") || "Status line"
                }
                className="w-[210px]"
                value={statusDisplayType}
                onChange={setStatusDisplayType}
                disabled={!enabled}
                options={[
                  {
                    value: "artist",
                    label:
                      t("settings.discord.status_display.artist") || "Artist",
                  },
                  {
                    value: "title",
                    label:
                      t("settings.discord.status_display.song") || "Song title",
                  },
                  {
                    value: "artist_title",
                    label:
                      t("settings.discord.status_display.artist_song") ||
                      "Artist - Song",
                  },
                  {
                    value: "title_artist",
                    label:
                      t("settings.discord.status_display.song_artist") ||
                      "Song - Artist",
                  },
                  {
                    value: "app",
                    label: t("settings.discord.status_display.app") || "Liner",
                  },
                ]}
              />
            ) : (
              <span />
            )
          }
        />

        {/* Timeline progress bar */}
        <SettingRow
          title={
            t("settings.discord.show_timeline.title") || "Playback timeline"
          }
          description={
            t("settings.discord.show_timeline.description") ||
            "Display interactive progress bar with elapsed and remaining track time."
          }
          explained
          titleKey="settings.discord.show_timeline.title"
          descKey="settings.discord.show_timeline.description"
          searchQuery={searchQuery}
          control={
            <ToggleSwitch
              checked={showTime}
              onChange={setShowTime}
              disabled={!enabled}
            />
          }
        />

        {/* Track artwork */}
        <SettingRow
          title={t("settings.discord.show_artwork.title") || "Track artwork"}
          description={
            t("settings.discord.show_artwork.description") ||
            "Show track or album cover in the Discord activity card."
          }
          titleKey="settings.discord.show_artwork.title"
          descKey="settings.discord.show_artwork.description"
          searchQuery={searchQuery}
          control={
            <ToggleSwitch
              checked={showArtwork}
              onChange={setShowArtwork}
              disabled={!enabled}
            />
          }
        />

        {/* Artist small image */}
        <SettingRow
          title={
            t("settings.discord.show_artist_image.title") ||
            "Artist Photo Badge"
          }
          description={
            t("settings.discord.show_artist_image.description") ||
            "Display the artist photo in a small circular badge on the bottom corner."
          }
          explained
          titleKey="settings.discord.show_artist_image.title"
          descKey="settings.discord.show_artist_image.description"
          searchQuery={searchQuery}
          control={
            <ToggleSwitch
              checked={showArtistSmallImage}
              onChange={setShowArtistSmallImage}
              disabled={!enabled}
            />
          }
        />

        {/* Show when paused */}
        <SettingRow
          title={t("settings.discord.show_paused.title") || "Show when paused"}
          description={
            t("settings.discord.show_paused.description") ||
            "Keep status visible on Discord with a paused indicator when music is paused."
          }
          explained
          titleKey="settings.discord.show_paused.title"
          descKey="settings.discord.show_paused.description"
          searchQuery={searchQuery}
          control={
            <ToggleSwitch
              checked={showPaused}
              onChange={setShowPaused}
              disabled={!enabled}
            />
          }
        />
      </SettingSection>

      {/* Profile Buttons */}
      <SettingSection
        label={t("settings.discord.section_buttons") || "Profile buttons"}
      >
        {/* Listen on Liner button */}
        <SettingRow
          title={
            t("settings.discord.show_button.title") ||
            "“Listen on Liner” button"
          }
          description={
            t("settings.discord.show_button.description") ||
            "Add an interactive button linking to the song on Liner."
          }
          titleKey="settings.discord.show_button.title"
          descKey="settings.discord.show_button.description"
          searchQuery={searchQuery}
          control={
            <ToggleSwitch
              checked={showButton}
              onChange={setShowButton}
              disabled={!enabled}
            />
          }
        />

        {/* Download Liner button */}
        <SettingRow
          title={
            t("settings.discord.show_download_button.title") ||
            "“Download Liner” button"
          }
          description={
            t("settings.discord.show_download_button.description") ||
            "Add an interactive button linking to tryliner.fun to download the app."
          }
          titleKey="settings.discord.show_download_button.title"
          descKey="settings.discord.show_download_button.description"
          searchQuery={searchQuery}
          control={
            <ToggleSwitch
              checked={showDownloadButton}
              onChange={setShowDownloadButton}
              disabled={!enabled}
            />
          }
        />
      </SettingSection>
    </div>
  );
}

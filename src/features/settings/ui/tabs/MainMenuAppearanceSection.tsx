import { useEffect, useRef, useState } from "react";
import {
  AddLine,
  CloseLine,
  Edit2Fill,
  LeftLine,
  RightLine,
} from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { Slider, ToggleSwitch } from "@/shared/ui";
import {
  MAX_PLAYLIST_INTERVAL_SEC,
  MIN_PLAYLIST_INTERVAL_SEC,
  defaultFraming,
  useMainMenuAppearanceStore,
  type Framing,
  type WallpaperMode,
} from "../../store/customizationStore";
import {
  MAX_WALLPAPER_PLAYLIST_ITEMS,
  WALLPAPER_ALL_ACCEPT,
  WALLPAPER_MOTION_ACCEPT,
  WALLPAPER_PLAYLIST_ACCEPT,
  classifyWallpaperFile,
  useWallpaperStore,
  type WallpaperSlideItem,
} from "../../store/wallpaperStore";
import { WallpaperFramingSettings } from "./WallpaperFramingSettings";
import {
  WallpaperCropModal,
  type WallpaperCropTarget,
} from "./WallpaperCropModal";
import {
  SegmentedControl,
  SettingBlock,
  SettingRow,
  SettingSection,
} from "../controls";

const INTERVAL_PRESETS = [3, 5, 8, 15, 30, 60] as const;

type PendingCrop =
  | {
      kind: "new-single";
      file: File;
      objectUrl: string;
      target: WallpaperCropTarget;
    }
  | {
      kind: "existing-single";
      target: WallpaperCropTarget;
    }
  | {
      kind: "playlist-slide";
      slideId: string;
      target: WallpaperCropTarget;
    };

function RangeControl({
  value,
  min,
  max,
  unit,
  ariaLabel,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  unit: string;
  ariaLabel: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex w-[195px] items-center gap-2.5">
      <div className="flex-1">
        <Slider
          value={value}
          min={min}
          max={max}
          step={1}
          showValue={false}
          ariaLabel={ariaLabel}
          onChange={onChange}
        />
      </div>
      <span className="w-[42px] shrink-0 text-right font-mono text-caption tabular-nums text-text-tertiary">
        {value}
        {unit}
      </span>
    </div>
  );
}

export function MainMenuAppearanceSection({
  searchQuery,
}: {
  searchQuery?: string;
}) {
  const { t } = useTranslation();
  const singleInputRef = useRef<HTMLInputElement>(null);
  const motionInputRef = useRef<HTMLInputElement>(null);
  const playlistInputRef = useRef<HTMLInputElement>(null);

  const blur = useMainMenuAppearanceStore((state) => state.blur);
  const dim = useMainMenuAppearanceStore((state) => state.dim);
  const focusX = useMainMenuAppearanceStore((state) => state.focusX);
  const focusY = useMainMenuAppearanceStore((state) => state.focusY);
  const zoom = useMainMenuAppearanceStore((state) => state.zoom);
  const wallpaperMode = useMainMenuAppearanceStore(
    (state) => state.wallpaperMode,
  );
  const playlistIntervalSec = useMainMenuAppearanceStore(
    (state) => state.playlistIntervalSec,
  );
  const playlistShuffle = useMainMenuAppearanceStore(
    (state) => state.playlistShuffle,
  );
  const setBlur = useMainMenuAppearanceStore((state) => state.setBlur);
  const setDim = useMainMenuAppearanceStore((state) => state.setDim);
  const setAllFraming = useMainMenuAppearanceStore(
    (state) => state.setAllFraming,
  );
  const setWallpaperMode = useMainMenuAppearanceStore(
    (state) => state.setWallpaperMode,
  );
  const setPlaylistIntervalSec = useMainMenuAppearanceStore(
    (state) => state.setPlaylistIntervalSec,
  );
  const setPlaylistShuffle = useMainMenuAppearanceStore(
    (state) => state.setPlaylistShuffle,
  );

  const wallpaper = useWallpaperStore();
  const [pendingCrop, setPendingCrop] = useState<PendingCrop | null>(null);
  const [savingCrop, setSavingCrop] = useState(false);

  const loadWallpaper = wallpaper.load;
  useEffect(() => {
    void loadWallpaper();
  }, [loadWallpaper]);

  const closePendingCrop = () => {
    setPendingCrop((current) => {
      if (current?.kind === "new-single") {
        URL.revokeObjectURL(current.objectUrl);
      }
      return null;
    });
  };

  useEffect(() => {
    return () => {
      if (pendingCrop?.kind === "new-single") {
        URL.revokeObjectURL(pendingCrop.objectUrl);
      }
    };
  }, [pendingCrop]);

  const handlePickedSingleFile = (file: File) => {
    const classified = classifyWallpaperFile(file);
    if (!classified) {
      useWallpaperStore.setState({
        error: "Choose a PNG, JPG, WebP, GIF, MP4, WebM, or MOV file.",
      });
      return;
    }
    if (file.size > 250 * 1024 * 1024) {
      useWallpaperStore.setState({
        error: "Wallpaper files must be 250 MB or smaller.",
      });
      return;
    }
    useWallpaperStore.setState({ error: null });
    const objectUrl = URL.createObjectURL(file);
    setPendingCrop((prev) => {
      if (prev?.kind === "new-single") URL.revokeObjectURL(prev.objectUrl);
      return {
        kind: "new-single",
        file,
        objectUrl,
        target: {
          src: objectUrl,
          name: file.name,
          type: classified.type,
          animatedImage: classified.animatedImage,
          initialFraming: { ...defaultFraming },
        },
      };
    });
  };

  const openExistingSingleCrop = () => {
    if (!wallpaper.url || !wallpaper.type) return;
    setPendingCrop({
      kind: "existing-single",
      target: {
        src: wallpaper.url,
        name: wallpaper.name ?? t("settings.main_menu_appearance.wallpaper"),
        type: wallpaper.type,
        animatedImage: wallpaper.animatedImage,
        initialFraming: { focusX, focusY, zoom },
      },
    });
  };

  const openSlideCrop = (slide: WallpaperSlideItem) => {
    setPendingCrop({
      kind: "playlist-slide",
      slideId: slide.id,
      target: {
        src: slide.url,
        name: slide.name,
        type: slide.type,
        animatedImage: slide.animatedImage,
        initialFraming: slide.framing,
      },
    });
  };

  const handleSaveCrop = async (framing: Framing) => {
    if (!pendingCrop) return;
    setSavingCrop(true);
    try {
      if (pendingCrop.kind === "new-single") {
        const ok = await wallpaper.setFile(pendingCrop.file, framing);
        if (ok) {
          setWallpaperMode("single");
          closePendingCrop();
        }
      } else if (pendingCrop.kind === "existing-single") {
        setAllFraming(framing);
        closePendingCrop();
      } else if (pendingCrop.kind === "playlist-slide") {
        await wallpaper.updatePlaylistSlideFraming(
          pendingCrop.slideId,
          framing,
        );
        closePendingCrop();
      }
    } finally {
      setSavingCrop(false);
    }
  };

  const handlePlaylistPick = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const { added } = await wallpaper.addPlaylistFiles(files);
    if (added > 0) {
      setWallpaperMode("playlist");
    }
  };

  const activeFocus = `${focusX}% ${focusY}%`;
  const activeMediaStyle = {
    objectPosition: activeFocus,
    transformOrigin: activeFocus,
    transform: `scale(${zoom / 100})`,
  };
  const remainingSlots = Math.max(
    0,
    MAX_WALLPAPER_PLAYLIST_ITEMS - wallpaper.playlist.length,
  );

  return (
    <SettingSection label={t("settings.main_menu_appearance.section")}>
      {/* Hidden file pickers */}
      <input
        ref={singleInputRef}
        type="file"
        accept={WALLPAPER_ALL_ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) handlePickedSingleFile(file);
          event.currentTarget.value = "";
        }}
      />
      <input
        ref={motionInputRef}
        type="file"
        accept={WALLPAPER_MOTION_ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) handlePickedSingleFile(file);
          event.currentTarget.value = "";
        }}
      />
      <input
        ref={playlistInputRef}
        type="file"
        multiple
        accept={WALLPAPER_PLAYLIST_ACCEPT}
        className="hidden"
        onChange={(event) => {
          void handlePlaylistPick(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />

      <SettingRow
        title={t("wallpaper_playlist.mode_title")}
        description={t("wallpaper_playlist.mode_desc")}
        titleKey="wallpaper_playlist.mode_title"
        descKey="wallpaper_playlist.mode_desc"
        searchQuery={searchQuery}
        control={
          <SegmentedControl<WallpaperMode>
            ariaLabel={t("wallpaper_playlist.mode_title")}
            value={wallpaperMode}
            onChange={setWallpaperMode}
            options={[
              {
                value: "single",
                label: t("wallpaper_playlist.mode_single"),
              },
              {
                value: "playlist",
                label: t("wallpaper_playlist.mode_playlist"),
              },
            ]}
          />
        }
      />

      {wallpaperMode === "single" ? (
        <>
          <SettingRow
            title={t("settings.main_menu_appearance.wallpaper")}
            description={t("settings.main_menu_appearance.wallpaper_desc")}
            titleKey="settings.main_menu_appearance.wallpaper"
            descKey="settings.main_menu_appearance.wallpaper_desc"
            searchQuery={searchQuery}
            control={
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  disabled={wallpaper.loading}
                  onClick={() => singleInputRef.current?.click()}
                  className="h-[32px] shrink-0 cursor-pointer rounded-control border-0 bg-fill px-3 text-caption font-[600] text-text-primary transition-colors hover:bg-fill-hover disabled:opacity-50"
                >
                  {wallpaper.loading
                    ? t("settings.main_menu_appearance.loading")
                    : wallpaper.name
                      ? t("settings.main_menu_appearance.change")
                      : t("settings.main_menu_appearance.choose")}
                </button>
                <button
                  type="button"
                  disabled={wallpaper.loading}
                  onClick={() => motionInputRef.current?.click()}
                  className="h-[32px] shrink-0 cursor-pointer rounded-control border-0 bg-fill px-3 text-caption font-[500] text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary disabled:opacity-50"
                >
                  {t("wallpaper_crop.add_video_gif")}
                </button>
                {wallpaper.url ? (
                  <>
                    <button
                      type="button"
                      disabled={wallpaper.loading}
                      onClick={openExistingSingleCrop}
                      className="inline-flex h-[32px] shrink-0 cursor-pointer items-center gap-1 rounded-control border-0 bg-fill px-2.5 text-caption font-[500] text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary disabled:opacity-50"
                    >
                      <Edit2Fill size={13} />
                      <span>{t("wallpaper_crop.crop_btn")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={wallpaper.loading}
                      onClick={() => void wallpaper.clear()}
                      className="h-[32px] shrink-0 cursor-pointer rounded-control border-0 bg-red-500/12 px-2.5 text-caption font-[500] text-red-400 transition-colors hover:bg-red-500/20 disabled:opacity-50"
                    >
                      {t("settings.main_menu_appearance.remove")}
                    </button>
                  </>
                ) : null}
              </div>
            }
          />

          {wallpaper.url && wallpaper.type ? (
            <div className="px-[16px] pb-[6px]">
              <button
                type="button"
                onClick={openExistingSingleCrop}
                className="group relative block aspect-[21/9] w-full cursor-pointer overflow-hidden rounded-item border border-border-alpha-14 bg-black p-0 text-left"
              >
                {wallpaper.type === "video" ? (
                  <video
                    src={wallpaper.url}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="absolute inset-0 h-full w-full object-cover"
                    style={activeMediaStyle}
                  />
                ) : (
                  <img
                    src={wallpaper.url}
                    alt={wallpaper.name ?? ""}
                    draggable={false}
                    className="absolute inset-0 h-full w-full object-cover"
                    style={activeMediaStyle}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                <div className="absolute right-2.5 bottom-2 left-2.5 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="rounded-control bg-black/60 px-2 py-0.5 text-[11px] font-[600] text-white backdrop-blur-md">
                      {wallpaper.type === "video"
                        ? t("wallpaper_crop.badge_video")
                        : wallpaper.animatedImage
                          ? t("wallpaper_crop.badge_gif")
                          : t("wallpaper_crop.badge_image")}
                    </span>
                    <span className="truncate text-caption font-[500] text-white/90">
                      {wallpaper.name}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-control bg-white/15 px-2 py-0.5 text-[11px] font-[500] text-white backdrop-blur-md transition-colors group-hover:bg-white/25">
                    {t("wallpaper_crop.click_to_crop")}
                  </span>
                </div>
              </button>
            </div>
          ) : null}

          {wallpaper.url ? (
            <WallpaperFramingSettings
              searchQuery={searchQuery}
              onOpenCrop={openExistingSingleCrop}
            />
          ) : null}
        </>
      ) : (
        <>
          <SettingBlock
            title={t("wallpaper_playlist.title")}
            description={t("wallpaper_playlist.description", {
              max: MAX_WALLPAPER_PLAYLIST_ITEMS,
            })}
            titleKey="wallpaper_playlist.title"
            descKey="wallpaper_playlist.description"
            searchQuery={searchQuery}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-caption font-[500] tabular-nums text-text-tertiary">
                {t("wallpaper_playlist.count", {
                  count: wallpaper.playlist.length,
                  max: MAX_WALLPAPER_PLAYLIST_ITEMS,
                })}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={wallpaper.loading || remainingSlots === 0}
                  onClick={() => playlistInputRef.current?.click()}
                  className="inline-flex h-[32px] cursor-pointer items-center gap-1.5 rounded-control border-0 bg-fill px-3 text-caption font-[600] text-text-primary transition-colors hover:bg-fill-hover disabled:cursor-default disabled:opacity-40"
                >
                  <AddLine size={14} />
                  <span>{t("wallpaper_playlist.add_images")}</span>
                </button>
                {wallpaper.playlist.length > 0 ? (
                  <button
                    type="button"
                    disabled={wallpaper.loading}
                    onClick={() => void wallpaper.clearPlaylist()}
                    className="h-[32px] cursor-pointer rounded-control border-0 bg-red-500/12 px-3 text-caption font-[500] text-red-400 transition-colors hover:bg-red-500/20 disabled:opacity-40"
                  >
                    {t("wallpaper_playlist.clear")}
                  </button>
                ) : null}
              </div>
            </div>

            {wallpaper.playlist.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {wallpaper.playlist.map((slide, index) => {
                  const isCurrent = index === wallpaper.activeSlideIndex;
                  const slideFocus = `${slide.framing.focusX}% ${slide.framing.focusY}%`;
                  return (
                    <div
                      key={slide.id}
                      onClick={() => wallpaper.setActiveSlideIndex(index)}
                      className={cn(
                        "group relative aspect-video cursor-pointer overflow-hidden rounded-control border bg-black transition-all",
                        isCurrent
                          ? "border-text-primary ring-1 ring-text-primary/50"
                          : "border-border-alpha-14 hover:border-border-alpha-33",
                      )}
                    >
                      <img
                        src={slide.url}
                        alt={slide.name}
                        draggable={false}
                        className="h-full w-full object-cover"
                        style={{
                          objectPosition: slideFocus,
                          transformOrigin: slideFocus,
                          transform: `scale(${slide.framing.zoom / 100})`,
                        }}
                      />
                      <span className="pointer-events-none absolute top-1 left-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-black/65 px-1 text-[10px] font-[600] tabular-nums text-white backdrop-blur-sm">
                        {index + 1}
                      </span>
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1 opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <div className="flex items-center gap-0.5">
                          {index > 0 ? (
                            <button
                              type="button"
                              aria-label={t("wallpaper_playlist.move_left")}
                              onClick={() =>
                                void wallpaper.reorderPlaylistSlide(
                                  index,
                                  index - 1,
                                )
                              }
                              className="inline-flex size-[22px] cursor-pointer items-center justify-center rounded bg-black/70 border-0 p-0 text-white hover:bg-black/90"
                            >
                              <LeftLine size={12} />
                            </button>
                          ) : null}
                          {index < wallpaper.playlist.length - 1 ? (
                            <button
                              type="button"
                              aria-label={t("wallpaper_playlist.move_right")}
                              onClick={() =>
                                void wallpaper.reorderPlaylistSlide(
                                  index,
                                  index + 1,
                                )
                              }
                              className="inline-flex size-[22px] cursor-pointer items-center justify-center rounded bg-black/70 border-0 p-0 text-white hover:bg-black/90"
                            >
                              <RightLine size={12} />
                            </button>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            title={t("wallpaper_crop.crop_btn")}
                            aria-label={t("wallpaper_crop.crop_btn")}
                            onClick={() => openSlideCrop(slide)}
                            className="inline-flex size-[22px] cursor-pointer items-center justify-center rounded bg-black/70 border-0 p-0 text-white hover:bg-black/90"
                          >
                            <Edit2Fill size={11} />
                          </button>
                          <button
                            type="button"
                            title={t("common.remove")}
                            aria-label={t("common.remove")}
                            onClick={() =>
                              void wallpaper.removePlaylistSlide(slide.id)
                            }
                            className="inline-flex size-[22px] cursor-pointer items-center justify-center rounded bg-red-500/80 border-0 p-0 text-white hover:bg-red-500"
                          >
                            <CloseLine size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {remainingSlots > 0 ? (
                  <button
                    type="button"
                    disabled={wallpaper.loading}
                    onClick={() => playlistInputRef.current?.click()}
                    className="flex aspect-video cursor-pointer flex-col items-center justify-center gap-1 rounded-control border border-dashed border-border-alpha-14 bg-fill-subtle text-text-tertiary transition-colors hover:border-border-alpha-33 hover:bg-fill hover:text-text-primary disabled:opacity-40"
                  >
                    <AddLine size={16} />
                    <span className="text-[10px] font-[500]">
                      {t("wallpaper_playlist.add_slot")}
                    </span>
                  </button>
                ) : null}
              </div>
            ) : (
              <button
                type="button"
                disabled={wallpaper.loading}
                onClick={() => playlistInputRef.current?.click()}
                className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-item border border-dashed border-border-alpha-14 bg-fill-subtle px-4 py-6 text-text-secondary transition-colors hover:border-border-alpha-33 hover:bg-fill hover:text-text-primary"
              >
                <AddLine size={20} />
                <span className="text-body font-[500]">
                  {t("wallpaper_playlist.empty_cta")}
                </span>
                <span className="text-caption text-text-tertiary">
                  {t("wallpaper_playlist.empty_hint", {
                    max: MAX_WALLPAPER_PLAYLIST_ITEMS,
                  })}
                </span>
              </button>
            )}
          </SettingBlock>

          <SettingBlock
            title={t("wallpaper_playlist.interval_title")}
            description={t("wallpaper_playlist.interval_desc")}
            titleKey="wallpaper_playlist.interval_title"
            descKey="wallpaper_playlist.interval_desc"
            searchQuery={searchQuery}
          >
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {INTERVAL_PRESETS.map((sec) => {
                  const selected = playlistIntervalSec === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPlaylistIntervalSec(sec)}
                      className={cn(
                        "h-[28px] cursor-pointer rounded-control border-0 px-2.5 font-mono text-caption font-[500] tabular-nums transition-colors",
                        selected
                          ? "bg-text-primary text-bg-canvas"
                          : "bg-fill text-text-secondary hover:bg-fill-hover hover:text-text-primary",
                      )}
                    >
                      {sec}s
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <Slider
                    value={playlistIntervalSec}
                    min={MIN_PLAYLIST_INTERVAL_SEC}
                    max={MAX_PLAYLIST_INTERVAL_SEC}
                    step={1}
                    showValue={false}
                    ariaLabel={t("wallpaper_playlist.interval_title")}
                    onChange={setPlaylistIntervalSec}
                  />
                </div>
                <span className="w-[46px] shrink-0 text-right font-mono text-caption font-[600] tabular-nums text-text-primary">
                  {playlistIntervalSec}s
                </span>
              </div>
            </div>
          </SettingBlock>

          <SettingRow
            title={t("wallpaper_playlist.shuffle_title")}
            description={t("wallpaper_playlist.shuffle_desc")}
            titleKey="wallpaper_playlist.shuffle_title"
            descKey="wallpaper_playlist.shuffle_desc"
            searchQuery={searchQuery}
            control={
              <ToggleSwitch
                checked={playlistShuffle}
                onChange={setPlaylistShuffle}
                ariaLabel={t("wallpaper_playlist.shuffle_title")}
              />
            }
          />
        </>
      )}

      {wallpaper.error && (
        <p className="m-0 px-4 pb-2 text-caption text-red-400">
          {wallpaper.error}
        </p>
      )}

      <SettingRow
        title={t("settings.main_menu_appearance.blur")}
        description={t("settings.main_menu_appearance.blur_desc")}
        titleKey="settings.main_menu_appearance.blur"
        descKey="settings.main_menu_appearance.blur_desc"
        searchQuery={searchQuery}
        control={
          <RangeControl
            value={blur}
            min={0}
            max={100}
            unit="px"
            ariaLabel={t("settings.main_menu_appearance.blur")}
            onChange={setBlur}
          />
        }
      />
      <SettingRow
        title={t("settings.main_menu_appearance.dim")}
        description={t("settings.main_menu_appearance.dim_desc")}
        titleKey="settings.main_menu_appearance.dim"
        descKey="settings.main_menu_appearance.dim_desc"
        searchQuery={searchQuery}
        control={
          <RangeControl
            value={Math.round(dim * 100)}
            min={0}
            max={80}
            unit="%"
            ariaLabel={t("settings.main_menu_appearance.dim")}
            onChange={(value) => setDim(value / 100)}
          />
        }
      />

      <WallpaperCropModal
        open={pendingCrop !== null}
        target={pendingCrop?.target ?? null}
        saving={savingCrop}
        onChangeFile={
          pendingCrop?.kind === "new-single" ||
          pendingCrop?.kind === "existing-single"
            ? () => singleInputRef.current?.click()
            : undefined
        }
        onClose={closePendingCrop}
        onSave={handleSaveCrop}
      />
    </SettingSection>
  );
}

import { useEffect, useRef, useState } from "react";
import {
  CloseLine,
  EyeCloseLine,
  EyeLine,
  Refresh1Line,
} from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import {
  Dialog,
  DialogActions,
  DialogButton,
  DialogHeader,
  Slider,
} from "@/shared/ui";
import {
  clampFraming,
  defaultFraming,
  useMainMenuAppearanceStore,
  type Framing,
} from "../../store/customizationStore";

export interface WallpaperCropTarget {
  src: string;
  name: string;
  type: "image" | "video";
  animatedImage: boolean;
  initialFraming: Framing;
}

export interface WallpaperCropModalProps {
  open: boolean;
  target: WallpaperCropTarget | null;
  saving?: boolean;
  onChangeFile?: () => void;
  onClose: () => void;
  onSave: (framing: Framing) => void | Promise<void>;
}

const PRESETS: Array<{ key: string; patch: Partial<Framing> }> = [
  { key: "center", patch: { focusX: 50, focusY: 50 } },
  { key: "top", patch: { focusX: 50, focusY: 15 } },
  { key: "bottom", patch: { focusX: 50, focusY: 85 } },
];

export function WallpaperCropModal({
  open,
  target,
  saving = false,
  onChangeFile,
  onClose,
  onSave,
}: WallpaperCropModalProps) {
  const { t } = useTranslation();
  const blur = useMainMenuAppearanceStore((s) => s.blur);
  const dim = useMainMenuAppearanceStore((s) => s.dim);

  const [framing, setFraming] = useState<Framing>(defaultFraming);
  const [previewEffects, setPreviewEffects] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(
    null,
  );
  const previewRef = useRef<HTMLDivElement>(null);
  const dragOriginRef = useRef<{
    x: number;
    y: number;
    focusX: number;
    focusY: number;
  } | null>(null);

  useEffect(() => {
    if (open && target) {
      setFraming(clampFraming(target.initialFraming));
      setDimensions(null);
      setDragging(false);
    }
  }, [open, target]);

  if (!target) return null;

  const badge =
    target.type === "video"
      ? t("wallpaper_crop.badge_video")
      : target.animatedImage
        ? t("wallpaper_crop.badge_gif")
        : t("wallpaper_crop.badge_image");

  const focus = `${framing.focusX}% ${framing.focusY}%`;
  const mediaStyle = {
    objectPosition: focus,
    transformOrigin: focus,
    transform: `scale(${framing.zoom / 100})`,
    filter: previewEffects
      ? `blur(${Math.round(blur * 0.45)}px) saturate(130%)`
      : undefined,
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    dragOriginRef.current = {
      x: event.clientX,
      y: event.clientY,
      focusX: framing.focusX,
      focusY: framing.focusY,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    const box = previewRef.current?.getBoundingClientRect();
    if (!origin || !box || box.width <= 0 || box.height <= 0) return;

    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    const sensitivity = 100 / Math.max(1, framing.zoom / 100);
    const nextX = origin.focusX - (dx / box.width) * sensitivity;
    const nextY = origin.focusY - (dy / box.height) * sensitivity;

    setFraming((current) =>
      clampFraming({ ...current, focusX: nextX, focusY: nextY }),
    );
  };

  const handlePointerEnd = () => {
    setDragging(false);
    dragOriginRef.current = null;
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const delta = event.deltaY < 0 ? 6 : -6;
    setFraming((current) =>
      clampFraming({ ...current, zoom: current.zoom + delta }),
    );
  };

  const isDefault =
    framing.focusX === defaultFraming.focusX &&
    framing.focusY === defaultFraming.focusY &&
    framing.zoom === defaultFraming.zoom;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next && !saving ? onClose() : undefined)}
      maxWidth={680}
      zIndex={270}
      className="p-0 overflow-hidden !bg-bg-surface dark:!bg-bg-elevated"
    >
      <DialogHeader
        className="px-[20px] pt-[18px] pb-[12px]"
        title={t("wallpaper_crop.title")}
        description={t("wallpaper_crop.description")}
        trailing={
          <button
            type="button"
            disabled={saving}
            aria-label={t("common.close")}
            onClick={onClose}
            className="-mt-[2px] -mr-[6px] inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-text-tertiary transition-colors hover:bg-fill hover:text-text-primary disabled:opacity-40"
          >
            <CloseLine size={17} />
          </button>
        }
      />

      <div className="flex flex-col gap-[16px] px-[20px] pb-[20px]">
        <div className="flex items-center justify-between gap-2 text-caption">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex shrink-0 items-center rounded-control bg-fill px-2 py-0.5 font-[600] tracking-wide text-text-primary">
              {badge}
            </span>
            <span className="truncate font-[500] text-text-secondary">
              {target.name}
            </span>
            {dimensions ? (
              <span className="shrink-0 tabular-nums text-text-tertiary">
                {dimensions.w}×{dimensions.h}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setPreviewEffects((v) => !v)}
            className={cn(
              "inline-flex h-[28px] shrink-0 cursor-pointer items-center gap-1.5 rounded-control border-0 px-2.5 text-caption font-[500] transition-colors",
              previewEffects
                ? "bg-fill-hover text-text-primary"
                : "bg-fill text-text-secondary hover:bg-fill-hover hover:text-text-primary",
            )}
          >
            {previewEffects ? (
              <EyeLine size={14} />
            ) : (
              <EyeCloseLine size={14} />
            )}
            <span>{t("wallpaper_crop.preview_effects")}</span>
          </button>
        </div>

        {/* Interactive 16:9 drag-to-pan + wheel-to-zoom crop preview */}
        <div
          ref={previewRef}
          role="application"
          aria-label={t("wallpaper_crop.canvas_label")}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onWheel={handleWheel}
          className={cn(
            "group relative aspect-video w-full overflow-hidden rounded-item border border-border-alpha-14 bg-black select-none touch-none",
            dragging ? "cursor-grabbing" : "cursor-grab",
          )}
        >
          {target.type === "video" ? (
            <video
              src={target.src}
              autoPlay
              loop
              muted
              playsInline
              onLoadedMetadata={(e) => {
                const el = e.currentTarget;
                if (el.videoWidth && el.videoHeight) {
                  setDimensions({ w: el.videoWidth, h: el.videoHeight });
                }
              }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              style={mediaStyle}
            />
          ) : (
            <img
              src={target.src}
              alt={target.name}
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                if (el.naturalWidth && el.naturalHeight) {
                  setDimensions({ w: el.naturalWidth, h: el.naturalHeight });
                }
              }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              style={mediaStyle}
            />
          )}

          {previewEffects && dim > 0 ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-black"
              style={{ opacity: dim }}
            />
          ) : null}

          {/* Rule-of-thirds visual crop grid */}
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-0 transition-opacity duration-200",
              dragging ? "opacity-85" : "opacity-35 group-hover:opacity-65",
            )}
          >
            <div className="absolute top-1/3 right-0 left-0 h-px bg-white/45" />
            <div className="absolute top-2/3 right-0 left-0 h-px bg-white/45" />
            <div className="absolute top-0 bottom-0 left-1/3 w-px bg-white/45" />
            <div className="absolute top-0 bottom-0 left-2/3 w-px bg-white/45" />
          </div>

          <div
            aria-hidden
            className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-[500] text-white/90 backdrop-blur-md"
          >
            {t("wallpaper_crop.drag_hint")}
          </div>
        </div>

        {/* Presets & fine framing sliders */}
        <div className="flex flex-col gap-3 rounded-item bg-fill-subtle p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() =>
                    setFraming((current) =>
                      clampFraming({ ...current, ...preset.patch }),
                    )
                  }
                  className="h-[28px] cursor-pointer rounded-control border-0 bg-fill px-2.5 text-caption font-[500] text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary"
                >
                  {t(`wallpaper_crop.preset_${preset.key}`)}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={isDefault}
              onClick={() => setFraming(defaultFraming)}
              className="inline-flex h-[28px] cursor-pointer items-center gap-1.5 rounded-control border-0 bg-fill px-2.5 text-caption font-[500] text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary disabled:cursor-default disabled:opacity-40"
            >
              <Refresh1Line size={12} />
              <span>{t("wallpaper_frame.reset")}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-caption">
                <span className="text-text-secondary">
                  {t("wallpaper_frame.zoom")}
                </span>
                <span className="font-mono font-[600] tabular-nums text-text-primary">
                  {framing.zoom}%
                </span>
              </div>
              <Slider
                value={framing.zoom}
                min={100}
                max={250}
                step={1}
                showValue={false}
                ariaLabel={t("wallpaper_frame.zoom")}
                onChange={(val) =>
                  setFraming((c) => clampFraming({ ...c, zoom: val }))
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-caption">
                <span className="text-text-secondary">
                  {t("wallpaper_frame.focusX")}
                </span>
                <span className="font-mono font-[600] tabular-nums text-text-primary">
                  {framing.focusX}%
                </span>
              </div>
              <Slider
                value={framing.focusX}
                min={0}
                max={100}
                step={1}
                showValue={false}
                ariaLabel={t("wallpaper_frame.focusX")}
                onChange={(val) =>
                  setFraming((c) => clampFraming({ ...c, focusX: val }))
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-caption">
                <span className="text-text-secondary">
                  {t("wallpaper_frame.focusY")}
                </span>
                <span className="font-mono font-[600] tabular-nums text-text-primary">
                  {framing.focusY}%
                </span>
              </div>
              <Slider
                value={framing.focusY}
                min={0}
                max={100}
                step={1}
                showValue={false}
                ariaLabel={t("wallpaper_frame.focusY")}
                onChange={(val) =>
                  setFraming((c) => clampFraming({ ...c, focusY: val }))
                }
              />
            </div>
          </div>
        </div>

        <DialogActions>
          {onChangeFile ? (
            <DialogButton disabled={saving} onClick={onChangeFile}>
              {t("wallpaper_crop.choose_other")}
            </DialogButton>
          ) : null}
          <DialogButton disabled={saving} onClick={onClose}>
            {t("common.cancel")}
          </DialogButton>
          <DialogButton
            variant="primary"
            disabled={saving}
            onClick={() => void onSave(framing)}
          >
            {saving
              ? t("settings.main_menu_appearance.loading")
              : t("wallpaper_crop.apply")}
          </DialogButton>
        </DialogActions>
      </div>
    </Dialog>
  );
}

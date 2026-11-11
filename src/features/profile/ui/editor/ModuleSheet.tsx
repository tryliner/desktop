import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { motion } from "framer-motion";
import { useTranslation } from "@/languages";
import type { UserPlaylist } from "@/shared/contracts";
import { cn } from "@/shared/lib";
import { ToggleSwitch } from "@/shared/ui";
import { SheetSegmented } from "./SheetSegmented";
import type { CardChange } from "../../hooks/useProfileEditor";
import { MODULE_SIZES, sizeKey } from "../../lib/gridMetrics";
import { profileSource } from "../../lib/profileSource";
import type {
  ModuleSettingInfo,
  ProfileModuleInfo,
  QuotableTrack,
  ShelfAlbum,
} from "../../model/modules";
import type { DraftCard, ModuleVisibility } from "../../model/types";
import { MakePublicDialog } from "./MakePublicDialog";
import CheckIcon from "~icons/ph/check-bold";
import MinusIcon from "~icons/ph/minus-bold";
import PlusIcon from "~icons/ph/plus-bold";

const VISIBILITIES: ModuleVisibility[] = ["everyone", "friends", "only_me"];
const EASE = [0.22, 1, 0.36, 1] as const;
const ENTRANCE = "cubic-bezier(0.22, 1, 0.36, 1)";

function Group({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: string;
  children: ReactNode;
}) {
  return (
    <section data-sheet-item className="flex flex-col gap-1.5">
      {title ? (
        <h4 className="m-0 px-3 text-[12px] font-[500] text-text-tertiary">
          {title}
        </h4>
      ) : null}
      <div className="overflow-hidden rounded-[14px] bg-white/[0.06] [&>*+*]:shadow-[inset_16px_0.5px_0_transparent,inset_0_0.5px_0_rgb(255_255_255/0.07)]">
        {children}
      </div>
      {footer ? (
        <p className="m-0 px-3 text-[12px] leading-[16px] text-text-tertiary">
          {footer}
        </p>
      ) : null}
    </section>
  );
}

function Row({
  label,
  stacked,
  children,
}: {
  label: string;
  stacked?: boolean;
  children: ReactNode;
}) {
  if (stacked) {
    return (
      <div className="flex flex-col gap-2 px-4 py-3">
        <span className="text-[13px] font-[500] text-text-primary">
          {label}
        </span>
        <div className="flex">{children}</div>
      </div>
    );
  }
  return (
    <div className="flex min-h-[46px] items-center justify-between gap-3 px-4 py-2">
      <span className="min-w-0 truncate text-[13px] font-[500] text-text-primary">
        {label}
      </span>
      <div className="flex shrink-0 items-center">{children}</div>
    </div>
  );
}

function Stepper({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  const button =
    "flex size-7 cursor-pointer items-center justify-center rounded-full border-0 bg-white/10 text-text-primary transition-[background-color,transform,opacity] duration-150 hover:bg-white/15 active:scale-90 disabled:cursor-default disabled:opacity-30";
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        aria-label="-"
        className={button}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <MinusIcon width={11} height={11} />
      </button>
      <motion.span
        key={value}
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: EASE }}
        className="w-5 text-center text-[14px] font-[600] text-text-primary tabular-nums"
      >
        {value}
      </motion.span>
      <button
        type="button"
        aria-label="+"
        className={button}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <PlusIcon width={11} height={11} />
      </button>
    </div>
  );
}

function OrderBadge({ order }: { order: number | null }) {
  return (
    <span
      className={cn(
        "flex size-[22px] shrink-0 items-center justify-center rounded-full text-[11px] font-[700] tabular-nums transition-[background-color,box-shadow,transform] duration-200",
        order !== null
          ? "scale-100 bg-emerald-500 text-black"
          : "scale-95 shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.22)]",
      )}
    >
      {order}
    </span>
  );
}

function PickRow({
  cover,
  title,
  subtitle,
  trailing,
  onClick,
  round,
}: {
  cover: string;
  title: string;
  subtitle: string;
  trailing: ReactNode;
  onClick: () => void;
  round?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-3 py-2 text-left transition-colors duration-150 hover:bg-white/[0.04] active:bg-white/[0.07]"
    >
      <span
        className={cn(
          "size-9 shrink-0 overflow-hidden bg-white/10",
          round ? "rounded-full" : "rounded-[7px]",
        )}
      >
        {cover ? (
          <img
            src={cover}
            alt=""
            draggable={false}
            className="size-full object-cover"
          />
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13px] font-[500] text-text-primary">
          {title}
        </span>
        <span className="truncate text-[12px] text-text-tertiary">
          {subtitle}
        </span>
      </span>
      {trailing}
    </button>
  );
}

function toggled(list: string[], id: string, max: number): string[] {
  if (list.includes(id)) return list.filter((item) => item !== id);
  return list.length >= max ? list : [...list, id];
}

function AlbumPicker({
  value,
  max,
  onChange,
}: {
  value: string[];
  max: number;
  onChange: (ids: string[]) => void;
}) {
  const { t } = useTranslation();
  const [albums, setAlbums] = useState<ShelfAlbum[]>([]);
  useEffect(() => {
    let alive = true;
    void profileSource.listAlbums().then((items) => alive && setAlbums(items));
    return () => {
      alive = false;
    };
  }, []);
  return (
    <Group
      title={`${t("profile.setting_albums")} · ${value.length}/${max}`}
      footer={t("profile.albums_hint")}
    >
      {albums.map((album) => {
        const index = value.indexOf(album.id);
        return (
          <PickRow
            key={album.id}
            cover={album.coverUrl}
            title={album.title}
            subtitle={album.artist}
            trailing={<OrderBadge order={index >= 0 ? index + 1 : null} />}
            onClick={() => onChange(toggled(value, album.id, max))}
          />
        );
      })}
    </Group>
  );
}

function PlaylistPicker({
  value,
  max,
  onChange,
}: {
  value: string[];
  max: number;
  onChange: (ids: string[]) => void;
}) {
  const { t } = useTranslation();
  const [playlists, setPlaylists] = useState<UserPlaylist[]>([]);
  const [confirming, setConfirming] = useState<UserPlaylist | null>(null);
  useEffect(() => {
    let alive = true;
    void profileSource
      .listPlaylists()
      .then((answer) => alive && setPlaylists(answer.items))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const pick = (playlist: UserPlaylist) => {
    if (!value.includes(playlist.id) && !playlist.isPublic) {
      setConfirming(playlist);
      return;
    }
    onChange(toggled(value, playlist.id, max));
  };
  return (
    <>
      <Group
        title={`${t("profile.setting_playlists")} · ${value.length}/${max}`}
        footer={t("profile.playlists_hint")}
      >
        {playlists.map((playlist) => {
          const index = value.indexOf(playlist.id);
          return (
            <PickRow
              key={playlist.id}
              cover={playlist.coverUrls[0] ?? ""}
              title={playlist.title}
              subtitle={
                playlist.isPublic
                  ? t("profile.tracks", { count: playlist.trackCount })
                  : t("profile.playlist_private")
              }
              trailing={<OrderBadge order={index >= 0 ? index + 1 : null} />}
              onClick={() => pick(playlist)}
            />
          );
        })}
      </Group>
      <MakePublicDialog
        playlist={confirming}
        onCancel={() => setConfirming(null)}
        onConfirm={async (playlist) => {
          const updated = await profileSource.setPlaylistVisibility(
            playlist.id,
            true,
          );
          setPlaylists((items) =>
            items.map((item) => (item.id === updated.id ? updated : item)),
          );
          onChange(toggled(value, playlist.id, max));
          setConfirming(null);
        }}
      />
    </>
  );
}

interface QuoteValue {
  trackIndex?: number;
  line?: string;
}

function QuotePicker({
  value,
  onChange,
}: {
  value: QuoteValue | null;
  onChange: (next: QuoteValue) => void;
}) {
  const { t } = useTranslation();
  const [tracks, setTracks] = useState<QuotableTrack[]>([]);
  useEffect(() => {
    let alive = true;
    void profileSource
      .listQuotableTracks()
      .then((items) => alive && setTracks(items));
    return () => {
      alive = false;
    };
  }, []);
  const selected =
    tracks.find((track) => Number(track.id) === value?.trackIndex) ?? tracks[0];
  return (
    <>
      <Group title={t("profile.setting_quote_song")}>
        {tracks.map((track) => (
          <PickRow
            key={track.id}
            cover={track.coverUrl}
            title={track.title}
            subtitle={track.artist}
            trailing={
              <OrderBadge order={track.id === selected?.id ? 1 : null} />
            }
            onClick={() =>
              onChange({ trackIndex: Number(track.id), line: track.lines[0] })
            }
          />
        ))}
      </Group>
      {selected ? (
        <Group title={t("profile.setting_quote_line")}>
          {selected.lines.map((line) => {
            const on = (value?.line ?? selected.lines[0]) === line;
            return (
              <button
                key={line}
                type="button"
                onClick={() =>
                  onChange({ trackIndex: Number(selected.id), line })
                }
                className={cn(
                  "flex w-full cursor-pointer items-start gap-3 border-0 px-4 py-3 text-left text-[14px] leading-[19px] font-[560] transition-[background-color,color] duration-200",
                  on
                    ? "bg-emerald-500/15 text-text-primary"
                    : "bg-transparent text-text-tertiary hover:bg-white/[0.04] hover:text-text-secondary",
                )}
              >
                <span className="min-w-0 flex-1">{line}</span>
                <span
                  className={cn(
                    "mt-0.5 shrink-0 text-emerald-400 transition-opacity duration-200",
                    on ? "opacity-100" : "opacity-0",
                  )}
                >
                  <CheckIcon width={13} height={13} />
                </span>
              </button>
            );
          })}
        </Group>
      ) : null}
    </>
  );
}

function recentMonths(): string[] {
  const now = new Date();
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1 - index, 1),
    );
    return date.toISOString().slice(0, 7);
  });
}

function MonthPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (month: string) => void;
}) {
  const { t, locale } = useTranslation();
  const months = useMemo(() => recentMonths(), []);
  const current = value ?? months[0];
  const format = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      }),
    [locale],
  );
  return (
    <Group title={t("profile.setting_month")}>
      <div className="flex gap-1.5 overflow-x-auto p-2 [scrollbar-width:none]">
        {months.map((month) => {
          const on = month === current;
          return (
            <button
              key={month}
              type="button"
              onClick={() => onChange(month)}
              className={cn(
                "relative shrink-0 cursor-pointer rounded-[10px] border-0 px-3 py-2 text-[13px] font-[560] capitalize transition-[background-color,color] duration-300",
                on
                  ? "bg-white/[0.12] text-text-primary"
                  : "bg-transparent text-text-tertiary hover:text-text-secondary",
              )}
            >
              <span className="relative">
                {format.format(new Date(`${month}-01T00:00:00Z`))}
              </span>
            </button>
          );
        })}
      </div>
    </Group>
  );
}

function SettingControl({
  setting,
  card,
  onSetting,
}: {
  setting: ModuleSettingInfo;
  card: DraftCard;
  onSetting: (name: string, value: unknown) => void;
}) {
  const { t } = useTranslation();
  const raw = card.settings[setting.name];
  switch (setting.kind) {
    case "range":
      return (
        <Row label={t("profile.setting_range")}>
          <SheetSegmented
            options={setting.values.map((value) => ({
              value,
              label: t(`profile.range_${value}`),
            }))}
            value={String(raw ?? setting.default) as typeof setting.default}
            onChange={(value) => onSetting(setting.name, value)}
          />
        </Row>
      );
    case "count":
      return (
        <Row label={t("profile.setting_limit")}>
          <Stepper
            value={typeof raw === "number" ? raw : setting.default}
            min={setting.min}
            max={setting.max}
            onChange={(value) => onSetting(setting.name, value)}
          />
        </Row>
      );
    case "toggle":
      return (
        <Row label={t(`profile.setting_${setting.name}`)}>
          <ToggleSwitch
            checked={typeof raw === "boolean" ? raw : setting.default}
            onChange={(value) => onSetting(setting.name, value)}
            ariaLabel={t(`profile.setting_${setting.name}`)}
          />
        </Row>
      );
    case "choice":
      return (
        <Row
          label={t(`profile.setting_${setting.name}`)}
          stacked={setting.values.length > 2}
        >
          <SheetSegmented
            options={setting.values.map((value) => ({
              value,
              label: t(`profile.${setting.name}_${value}`),
            }))}
            value={typeof raw === "string" ? raw : setting.default}
            onChange={(value) => onSetting(setting.name, value)}
          />
        </Row>
      );
    default:
      return null;
  }
}

const INLINE_KINDS = new Set(["range", "count", "toggle", "choice"]);

export interface ModuleSheetProps {
  card: DraftCard;
  info: ProfileModuleInfo;
  onChange: (change: CardChange) => void;
  onResize: (w: number, h: number) => void;
  onRemove: () => void;
  onDone: () => void;
}

export function ModuleSheet({
  card,
  info,
  onChange,
  onResize,
  onRemove,
  onDone,
}: ModuleSheetProps) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const items = listRef.current?.querySelectorAll("[data-sheet-item]") ?? [];
    items.forEach((item, index) => {
      item.animate(
        [
          { opacity: 0, transform: "translateY(12px)", filter: "blur(4px)" },
          { opacity: 1, transform: "none", filter: "blur(0px)" },
        ],
        {
          duration: 440,
          delay: 110 + index * 45,
          easing: ENTRANCE,
          fill: "backwards",
        },
      );
    });
  }, []);
  const onSetting = (name: string, value: unknown) =>
    onChange({ settings: { [name]: value } });
  const inline = info.settings.filter((setting) =>
    INLINE_KINDS.has(setting.kind),
  );
  const pickers = info.settings.filter(
    (setting) => !INLINE_KINDS.has(setting.kind),
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-3 px-1 pb-4">
        <div className="min-w-0 flex-1">
          <h3 className="m-0 truncate text-[17px] font-[650] tracking-[-0.01em] text-text-primary">
            {t(`profile.modules.${card.type}`)}
          </h3>
          <p className="m-0 truncate text-[12px] text-text-tertiary">
            {t("profile.focus_hint")}
          </p>
        </div>
        <button
          type="button"
          onClick={onDone}
          className="h-8 shrink-0 cursor-pointer rounded-full border-0 bg-white px-4 text-[13px] font-[600] text-black transition-transform duration-150 active:scale-95"
        >
          {t("profile.done")}
        </button>
      </header>
      <div
        ref={listRef}
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-1 pb-2 [scrollbar-width:none]"
      >
        {inline.length > 0 ? (
          <Group title={t("profile.section_show")}>
            {inline.map((setting) => (
              <SettingControl
                key={setting.name}
                setting={setting}
                card={card}
                onSetting={onSetting}
              />
            ))}
          </Group>
        ) : null}
        {pickers.map((setting) => {
          const raw = card.settings[setting.name];
          switch (setting.kind) {
            case "albums":
              return (
                <AlbumPicker
                  key={setting.name}
                  max={setting.max}
                  value={
                    Array.isArray(raw) ? (raw as string[]) : setting.default
                  }
                  onChange={(ids) => onSetting(setting.name, ids)}
                />
              );
            case "playlists":
              return (
                <PlaylistPicker
                  key={setting.name}
                  max={setting.max}
                  value={Array.isArray(raw) ? (raw as string[]) : []}
                  onChange={(ids) => onSetting(setting.name, ids)}
                />
              );
            case "quote":
              return (
                <QuotePicker
                  key={setting.name}
                  value={(raw as QuoteValue | null | undefined) ?? null}
                  onChange={(next) => onSetting(setting.name, next)}
                />
              );
            case "month":
              return (
                <MonthPicker
                  key={setting.name}
                  value={typeof raw === "string" ? raw : null}
                  onChange={(month) => onSetting(setting.name, month)}
                />
              );
            default:
              return null;
          }
        })}
        <Group title={t("profile.section_card")}>
          <Row label={t("profile.setting_size")}>
            <SheetSegmented
              options={MODULE_SIZES.map((size) => ({
                value: sizeKey(size),
                label: `${size.w}×${size.h}`,
              }))}
              value={sizeKey(card)}
              onChange={(value) => {
                const size = MODULE_SIZES.find(
                  (item) => sizeKey(item) === value,
                );
                if (size) onResize(size.w, size.h);
              }}
            />
          </Row>
          <Row label={t("profile.setting_visibility")} stacked>
            <SheetSegmented
              options={VISIBILITIES.map((value) => ({
                value,
                label: t(`profile.visibility_${value}`),
              }))}
              value={card.visibility}
              onChange={(value) => onChange({ visibility: value })}
            />
          </Row>
        </Group>
        <div data-sheet-item>
          <button
            type="button"
            onClick={onRemove}
            className="h-11 w-full cursor-pointer rounded-[14px] border-0 bg-white/[0.06] text-[13px] font-[600] text-red-400 transition-colors duration-150 hover:bg-red-500/10"
          >
            {t("profile.remove_module")}
          </button>
        </div>
      </div>
    </div>
  );
}

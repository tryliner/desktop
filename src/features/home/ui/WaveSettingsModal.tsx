import { memo, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckFill, CloseLine, PlayFill } from "@mingcute/react";
import { useTranslation } from "@/languages";
import {
  Dialog,
  DialogActions,
  DialogButton,
  DialogHeader,
} from "@/shared/ui";
import { cn } from "@/shared/lib";
import { useGlideHeight } from "@/features/profile/ui/modules/useGlideHeight";
import IconSwap from "./IconSwap";

const MODAL_EASE = [0.22, 1, 0.36, 1] as const;

export type WaveDiscoveryMode = "familiar" | "balanced" | "fresh";

export interface WaveStyleOption {
  id: string;
  label: string | null;
  artist: { id: string | null; name: string };
  share: number;
}

export type WaveStylesStatus = "loading" | "ready" | "no_taste" | "failed";

export interface WaveSettingsModalProps {
  open: boolean;
  onClose: () => void;
  styleId: string | null;
  discovery: WaveDiscoveryMode;
  styles: WaveStyleOption[];
  stylesStatus?: WaveStylesStatus;
  starting?: boolean;
  onApply: (styleId: string | null, discovery: WaveDiscoveryMode) => void;
}

const BRAND_ACCENT = "var(--accent-brand-text)";
const SELECTED_TILE_CLASS =
  "bg-accent-brand/35 dark:bg-accent-brand/18 text-text-primary";
const IDLE_TILE_CLASS =
  "bg-fill text-text-secondary hover:bg-fill-hover hover:text-text-primary";

function StyleChip({
  selected,
  title,
  hint,
  meta,
  onSelect,
}: {
  selected: boolean;
  title: string;
  hint?: string;
  meta?: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      title={hint ? `${title} · ${hint}` : title}
      className={cn(
        "inline-flex max-w-full items-center rounded-full border-0 py-[7px] pl-[14px] pr-[14px] text-label font-[500] transition-[background-color,color,transform] duration-200 ease-out cursor-pointer active:scale-[0.96]",
        selected ? SELECTED_TILE_CLASS : IDLE_TILE_CLASS,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden transition-[width,margin,opacity,transform] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)]",
          selected
            ? "mr-[6px] w-[14px] scale-100 opacity-100"
            : "mr-0 w-0 scale-50 opacity-0",
        )}
        style={{ color: BRAND_ACCENT }}
      >
        <CheckFill size={14} className="shrink-0" />
      </span>
      <span className="truncate text-text-primary">{title}</span>
      {meta && (
        <span className="ml-[6px] shrink-0 text-caption font-[400] text-text-tertiary">
          {meta}
        </span>
      )}
    </button>
  );
}

function WaveSettingsModal({
  open,
  onClose,
  styleId,
  discovery,
  styles,
  stylesStatus = "ready",
  starting = false,
  onApply,
}: WaveSettingsModalProps) {
  const { locale, t } = useTranslation();
  const isRu = locale === "ru";
  const isUk = locale === "uk";
  const stylesStageRef = useGlideHeight<HTMLDivElement>();

  const [draftStyleId, setDraftStyleId] = useState<string | null>(styleId);
  const [draftDiscovery, setDraftDiscovery] =
    useState<WaveDiscoveryMode>(discovery);

  useEffect(() => {
    if (!open) return;
    setDraftStyleId(styleId);
    setDraftDiscovery(discovery);
  }, [open, styleId, discovery]);

  useEffect(() => {
    if (stylesStatus !== "ready" || draftStyleId === null) return;
    if (!styles.some((item) => item.id === draftStyleId)) {
      setDraftStyleId(null);
    }
  }, [stylesStatus, styles, draftStyleId]);

  const discoveryOptions: {
    value: WaveDiscoveryMode;
    label: string;
    caption: string;
  }[] = isRu
    ? [
        { value: "familiar", label: "Знакомое", caption: "~10% нового" },
        { value: "balanced", label: "Баланс", caption: "Ваш ритм" },
        { value: "fresh", label: "Свежее", caption: "~70% нового" },
      ]
    : isUk
      ? [
          { value: "familiar", label: "Знайоме", caption: "~10% нового" },
          { value: "balanced", label: "Баланс", caption: "Ваш темп" },
          { value: "fresh", label: "Свіже", caption: "~70% нового" },
        ]
      : [
          { value: "familiar", label: "Familiar", caption: "~10% new" },
          { value: "balanced", label: "Balanced", caption: "Your pace" },
          { value: "fresh", label: "Fresh", caption: "~70% new" },
        ];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next && !starting ? onClose() : undefined)}
      maxWidth={440}
      className="pt-[20px]"
    >
      <button
        type="button"
        aria-label={t("common.close")}
        onClick={onClose}
        disabled={starting}
        className="absolute top-[12px] right-[12px] z-10 inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-[9px] border-0 bg-transparent p-0 text-text-tertiary transition-colors hover:bg-fill hover:text-text-primary disabled:pointer-events-none disabled:opacity-40"
      >
        <CloseLine size={17} />
      </button>

      <div className="flex flex-col gap-[18px] px-[20px] pb-[20px]">
        <DialogHeader
          className="pr-[28px]"
          title={
            isRu
              ? "Настроить волну"
              : isUk
                ? "Налаштувати хвилю"
                : "Configure My Wave"
          }
          description={
            isRu
              ? "Выберите стиль из вашего вкуса и долю новых треков"
              : isUk
                ? "Оберіть стиль із вашого смаку та частку нових треків"
                : "Choose a corner of your taste and how fresh the mix feels"
          }
        />

        <div className="flex flex-col gap-[10px]">
          <span className="text-label font-[500] text-text-primary">
            {isRu ? "Стиль" : isUk ? "Стиль" : "Style"}
          </span>

          <div ref={stylesStageRef} className="relative overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              {stylesStatus === "loading" ? (
                <motion.div
                  key="styles-loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16, ease: MODAL_EASE }}
                  className="flex flex-wrap gap-[8px]"
                  role="group"
                >
                  <StyleChip
                    selected={draftStyleId === null}
                    onSelect={() => setDraftStyleId(null)}
                    title={
                      isRu ? "Всё подряд" : isUk ? "Усе підряд" : "Everything"
                    }
                  />
                  {[92, 74, 84, 78, 98].map((w, idx) => (
                    <span
                      key={idx}
                      aria-hidden
                      className="h-[34px] animate-pulse rounded-full bg-fill"
                      style={{ width: w }}
                    />
                  ))}
                </motion.div>
              ) : (
                <motion.div
                  key={`styles-${stylesStatus}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.26, ease: MODAL_EASE }}
                  className="flex flex-col gap-[10px]"
                >
                  <div className="flex flex-wrap gap-[8px]" role="group">
                    <StyleChip
                      selected={draftStyleId === null}
                      onSelect={() => setDraftStyleId(null)}
                      title={
                        isRu ? "Всё подряд" : isUk ? "Усе підряд" : "Everything"
                      }
                    />
                    {styles.map((item) => {
                      const pct = Math.max(1, Math.round(item.share * 100));
                      return (
                        <StyleChip
                          key={item.id}
                          selected={draftStyleId === item.id}
                          onSelect={() => setDraftStyleId(item.id)}
                          title={item.label || item.artist.name}
                          hint={item.label ? item.artist.name : undefined}
                          meta={`${pct}%`}
                        />
                      );
                    })}
                  </div>
                  {stylesStatus === "no_taste" ? (
                    <p className="m-0 text-caption text-text-tertiary">
                      {isRu
                        ? "Послушайте ещё немного треков — стили появятся автоматически."
                        : isUk
                          ? "Послухайте ще трохи треків — стилі з'являться автоматично."
                          : "Listen to a few more tracks and your styles will appear here."}
                    </p>
                  ) : stylesStatus === "failed" ? (
                    <p className="m-0 text-caption text-text-tertiary">
                      {isRu
                        ? "Не удалось загрузить стили — можно запустить всё подряд."
                        : isUk
                          ? "Не вдалося завантажити стилі — можна запустити усе підряд."
                          : "Couldn't load styles right now — Everything still works."}
                    </p>
                  ) : stylesStatus === "ready" && styles.length === 0 ? (
                    <p className="m-0 text-caption text-text-tertiary">
                      {isRu
                        ? "Пока ваш вкус складывается в один стиль."
                        : isUk
                          ? "Поки ваш смак складається в один стиль."
                          : "Your listening sits in one style for now."}
                    </p>
                  ) : null}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="flex flex-col gap-[10px]">
          <span className="text-label font-[500] text-text-primary">
            {isRu ? "Новизна" : isUk ? "Новизна" : "Discovery"}
          </span>

          <div
            role="radiogroup"
            className="relative grid grid-cols-3 gap-[2px] rounded-item bg-fill/60 p-[2px]"
          >
            <span
              aria-hidden
              className="pointer-events-none absolute top-[2px] bottom-[2px] left-[2px] rounded-[10px] bg-accent-brand/20 dark:bg-accent-brand/12 transition-transform duration-250 ease-[cubic-bezier(0.32,0.72,0,1)]"
              style={{
                width: "calc((100% - 8px) / 3)",
                transform: `translateX(calc(${Math.max(
                  0,
                  discoveryOptions.findIndex((o) => o.value === draftDiscovery),
                )} * (100% + 2px)))`,
              }}
            />
            {discoveryOptions.map((option) => {
              const selected = draftDiscovery === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDraftDiscovery(option.value)}
                  className={cn(
                    "relative z-10 cursor-pointer rounded-[10px] border-0 bg-transparent px-[10px] py-[6px] text-label font-[400] leading-[1.25] transition-colors duration-150",
                    selected
                      ? "text-text-primary"
                      : "text-text-secondary hover:text-text-primary",
                  )}
                >
                  <span className="block">{option.label}</span>
                  <span className="block text-caption font-[400] text-text-tertiary">
                    {option.caption}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <DialogActions className="flex-nowrap pt-[2px]">
          <DialogButton onClick={onClose} disabled={starting}>
            {t("common.cancel") ||
              (isRu ? "Отмена" : isUk ? "Скасувати" : "Cancel")}
          </DialogButton>
          <DialogButton
            variant="primary"
            aria-busy={starting}
            className={starting ? "pointer-events-none" : undefined}
            onClick={() => {
              if (!starting) onApply(draftStyleId, draftDiscovery);
            }}
          >
            <IconSwap loading={starting}>
              <PlayFill size={16} />
            </IconSwap>
            <span>{isRu ? "Слушать" : isUk ? "Слухати" : "Play"}</span>
          </DialogButton>
        </DialogActions>
      </div>
    </Dialog>
  );
}

export default memo(WaveSettingsModal);

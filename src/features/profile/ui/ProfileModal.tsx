import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { resolveApiErrorMessage } from "@/shared/api";
import type {
  LayoutModule,
  ProfileModule,
  ProfileView,
} from "../model/modules";
import { cn } from "@/shared/lib";
import { useTheme } from "next-themes";
import PageCoverBackdrop from "@/features/navigation/ui/PageCoverBackdrop";
import { PANEL_GLASS_CLASS, showToast } from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useBannerUpload } from "../hooks/useBannerUpload";
import { useCardDrag, type DragItem } from "../hooks/useCardDrag";
import { useProfileEditor } from "../hooks/useProfileEditor";
import { useProfileView } from "../hooks/useProfileView";
import { newCard } from "../lib/draft";
import { placeAt } from "../lib/grid";
import {
  CARD_RADIUS,
  designHeight,
  designWidth,
  gridScale,
  sizeOf,
} from "../lib/gridMetrics";
import { profileSource } from "../lib/profileSource";
import type { DraftCard } from "../model/types";
import { DiscordConnectDialog } from "./DiscordConnectDialog";
import { ProfileActions, ProfileSocials } from "./ProfileActions";
import { ProfileGrid, type GridItem } from "./ProfileGrid";
import { ProfileAbout, ProfileIdentity } from "./ProfileIdentity";
import { ProfileEditorPanel } from "./editor/ProfileEditorPanel";
import { ModuleFocus } from "./editor/ModuleFocus";
import { ModuleSheet } from "./editor/ModuleSheet";
import { UnsavedChangesDialog } from "./editor/UnsavedChangesDialog";
import { EmptyModule } from "./modules/BasicModules";
import { ProfileModuleView } from "./modules/ProfileModuleView";
import CloseLargeIcon from "~icons/carbon/close-large";
import PenSharpFillIcon from "~icons/keyline-icons/pen-sharp-fill";
import ImageIcon from "~icons/ph/image";
import SquaresIcon from "~icons/ph/squares-four";

const PROFILE_WIDTH = 820;
const EDITOR_WIDTH = 308;
const PANELS_GAP = 12;
const PANEL_CLASS = cn(
  PANEL_GLASS_CLASS,
  "!rounded-[16px] border-2 border-black/10 shadow-[0_24px_80px_rgba(0,0,0,0.35)] dark:border-white/10",
);
const BANNER_BUTTON_CLASS =
  "absolute top-2 z-10 flex h-7 cursor-pointer items-center justify-center rounded-control border-0 bg-bg-glass text-text-primary backdrop-blur-[4px] transition-colors duration-150 hover:bg-fill-strong active:scale-95";
const LAYOUT_TRANSITION = { duration: 0.42, ease: [0.2, 0.8, 0.2, 1] } as const;

export interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profileRef: string | null;
}

interface Lift {
  key: string;
  origin: DOMRect | null;
  closing: boolean;
}

function layoutOf(card: DraftCard): LayoutModule {
  return {
    id: card.id ?? card.key,
    type: card.type,
    x: card.x,
    y: card.y,
    w: card.w,
    h: card.h,
    visibility: card.visibility,
    settings: card.settings,
  } as LayoutModule;
}

function viewCards(view: ProfileView): DraftCard[] {
  return view.modules.map((module) => ({
    key: module.id,
    id: module.id,
    type: module.type,
    x: module.x,
    y: module.y,
    w: module.w,
    h: module.h,
    visibility: module.visibility ?? "everyone",
    settings: {},
  }));
}

export default function ProfileModal({
  open,
  onClose,
  profileRef,
}: ProfileModalProps) {
  const { t } = useTranslation();
  const me = useAuthStore((state) => state.user);
  const { view, reload } = useProfileView(profileRef);
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [discordOpen, setDiscordOpen] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const gridObserver = useRef<ResizeObserver | null>(null);
  const [gridWidth, setGridWidth] = useState(0);
  const attachGrid = useCallback((element: HTMLDivElement | null) => {
    gridRef.current = element;
    gridObserver.current?.disconnect();
    gridObserver.current = null;
    if (!element) return;
    setGridWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setGridWidth(entry.contentRect.width);
    });
    observer.observe(element);
    gridObserver.current = observer;
  }, []);
  const scale = gridScale(gridWidth);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const panelRef = useRef<HTMLDivElement>(null);

  const isOwner = view?.isOwner ?? false;
  const editor = useProfileEditor(open && isOwner, editing);
  const reloadView = useCallback(() => void reload(), [reload]);
  const banner = useBannerUpload(reloadView);
  const { resolvedTheme } = useTheme();
  const inEditor = editing;

  useEffect(() => {
    if (!editing || editor.ready || !editor.error) return;
    showToast(
      resolveApiErrorMessage(editor.error, t, "profile.editor_failed"),
      "error",
    );
    setEditing(false);
  }, [editing, editor.ready, editor.error, t]);

  const modulesById = useMemo(
    () => new Map((view?.modules ?? []).map((module) => [module.id, module])),
    [view],
  );
  const previewsByType = useMemo(
    () => new Map(editor.previews.map((module) => [module.type, module])),
    [editor.previews],
  );
  const myAvatar = me?.avatarUrl;
  const ownerAvatar = view?.user.avatarUrl;
  const ownView = view?.isOwner ?? false;
  const [tasteMock, setTasteMock] = useState<{
    avatars: string[];
    partner: string;
  } | null>(null);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    void profileSource.tasteMock().then((mock) => alive && setTasteMock(mock));
    return () => {
      alive = false;
    };
  }, [open]);
  const avatarUrls = useMemo(
    () =>
      tasteMock?.avatars ??
      (ownView
        ? [ownerAvatar ?? null, null]
        : [myAvatar ?? null, ownerAvatar ?? null]),
    [tasteMock, ownView, myAvatar, ownerAvatar],
  );
  const partnerName =
    tasteMock?.partner ?? (ownView ? null : (me?.username ?? null));

  const [lift, setLift] = useState<Lift | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const focusedCard =
    inEditor && lift
      ? editor.draft.find((card) => card.key === lift.key)
      : undefined;
  const sheetOpen = Boolean(focusedCard) && !lift?.closing;

  const openFocus = useCallback(
    (key: string) => {
      const slot = gridRef.current?.querySelector(
        `[data-card-key="${CSS.escape(key)}"]`,
      );
      setLift({
        key,
        origin: slot ? slot.getBoundingClientRect() : null,
        closing: false,
      });
      editor.focus(key);
    },
    [editor],
  );
  const closeFocus = useCallback(() => {
    setLift((current) =>
      current && !current.closing ? { ...current, closing: true } : current,
    );
  }, []);
  const finishFocus = useCallback(() => {
    setLift(null);
    editor.focus(null);
  }, [editor]);
  const focusedInfo = focusedCard ? editor.infoOf(focusedCard.type) : undefined;
  const [previewed, setPreviewed] = useState<
    ReadonlyMap<string, { module: ProfileModule; stamp: number }>
  >(() => new Map());
  const focusedLayout = focusedCard
    ? JSON.stringify(layoutOf(focusedCard))
    : "";

  useEffect(() => {
    if (!focusedCard) return;
    let alive = true;
    const key = focusedCard.key;
    void profileSource.previewModule(layoutOf(focusedCard)).then((module) => {
      if (!alive || !module) return;
      setPreviewed((current) =>
        new Map(current).set(key, {
          module,
          stamp: (current.get(key)?.stamp ?? 0) + 1,
        }),
      );
    });
    return () => {
      alive = false;
    };
  }, [focusedLayout]);

  useEffect(() => {
    if (inEditor) return;
    setPreviewed(new Map());
    setLift(null);
    setCatalogOpen(false);
  }, [inEditor]);

  useEffect(() => {
    if (!focusedCard) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      closeFocus();
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [focusedCard, closeFocus]);

  const contents = useMemo(
    () => new Map<string, ReactNode>(),
    [modulesById, previewsByType, avatarUrls, t],
  );
  const contentFor = useCallback(
    (card: DraftCard) => {
      const preview = previewed.get(card.key);
      const cacheKey = `${card.key}:${card.id ?? card.type}:${card.w}x${card.h}:${preview?.stamp ?? 0}`;
      const cached = contents.get(cacheKey);
      if (cached) return cached;
      const module: ProfileModule | undefined =
        preview?.module ??
        (card.id ? modulesById.get(card.id) : undefined) ??
        previewsByType.get(card.type);
      const content = module ? (
        <ProfileModuleView
          module={module}
          size={sizeOf(card)}
          avatarUrls={avatarUrls}
          partnerName={partnerName}
        />
      ) : (
        <EmptyModule
          title={t(`profile.modules.${card.type}`)}
          message={t("profile.module_after_save")}
        />
      );
      contents.set(cacheKey, content);
      return content;
    },
    [
      contents,
      modulesById,
      previewsByType,
      previewed,
      avatarUrls,
      partnerName,
      t,
    ],
  );

  const drag = useCardDrag({
    gridRef,
    scale: () => scaleRef.current,
    panelRef,
    onDrop: (item, cell) => editor.place(item.card, cell.x, cell.y),
    onRemove: (item) => editor.remove(item.card.key),
    onTap: (item) => {
      if (item.source === "grid") openFocus(item.card.key);
    },
  });

  const viewedCards = useMemo(() => (view ? viewCards(view) : []), [view]);
  const baseCards = inEditor && editor.ready ? editor.draft : viewedCards;
  const live = drag.live;
  const items: GridItem[] = useMemo(() => {
    const shown =
      live?.over === "grid" && live.cell
        ? placeAt(baseCards, live.item.card, live.cell.x, live.cell.y)
        : baseCards;
    return shown.map((card) => ({ ...card, content: contentFor(card) }));
  }, [baseCards, live, contentFor]);

  const guard = (action: () => void) => {
    if (editing && editor.dirty) setPending(() => action);
    else action();
  };
  const stopEditing = () => {
    editor.discard();
    setEditing(false);
  };
  const close = () =>
    guard(() => {
      setEditing(false);
      onClose();
    });

  const save = async () => {
    const outcome = await editor.save();
    if (outcome === "saved") {
      setEditing(false);
      await reload();
    } else if (outcome === "conflict") {
      showToast(t("profile.save_conflict"), "error");
    } else {
      showToast(
        resolveApiErrorMessage(editor.error, t, "profile.save_failed"),
        "error",
      );
    }
  };

  const draftRef = useRef(editor.draft);
  draftRef.current = editor.draft;
  const beginDrag = drag.begin;
  const startCardDrag = useCallback(
    (event: React.PointerEvent<HTMLDivElement>, key: string) => {
      const card = draftRef.current.find((candidate) => candidate.key === key);
      if (card) beginDrag(event, { card, source: "grid" }, event.currentTarget);
    },
    [beginDrag],
  );
  const startPreviewDrag = (
    event: React.PointerEvent<HTMLDivElement>,
    preview: ProfileModule,
  ) => {
    const info = editor.infoOf(preview.type);
    if (!info) return;
    const item: DragItem = { card: newCard(info), source: "inventory" };
    drag.begin(event, item, event.currentTarget);
  };

  const profileWidth = `min(${PROFILE_WIDTH}px, calc(100vw - 32px))`;
  const shift = inEditor && catalogOpen ? -(EDITOR_WIDTH + PANELS_GAP) / 2 : 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? undefined : close())}
      maxWidth={PROFILE_WIDTH}
      backdropClassName="bg-black/30 backdrop-blur-[11px]"
      className="!w-auto !overflow-visible !bg-transparent !p-0 !shadow-none !backdrop-blur-none !backdrop-saturate-100"
    >
      <motion.div
        className="relative flex max-h-[85vh]"
        style={{ width: profileWidth }}
        animate={{ x: shift }}
        initial={false}
        transition={LAYOUT_TRANSITION}
      >
        <div
          className={cn(
            PANEL_CLASS,
            "relative flex min-h-0 w-full overflow-hidden",
            focusedCard && "pointer-events-none",
          )}
        >
          <PageCoverBackdrop
            coverSrc={view?.user.bannerUrl ?? null}
            isDark={resolvedTheme !== "light"}
          />
          <div className="relative min-h-0 w-full overflow-y-auto [scrollbar-gutter:stable]">
            {view?.user.bannerUrl ? (
              <img
                src={view.user.bannerUrl}
                alt=""
                draggable={false}
                className="pointer-events-none absolute inset-x-0 top-0 h-52 w-full object-cover select-none [mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.8),transparent_200px)]"
              />
            ) : null}
            <button
              type="button"
              aria-label={t("common.close")}
              onClick={close}
              className={cn(BANNER_BUTTON_CLASS, "left-2 w-7")}
            >
              <CloseLargeIcon width={16} height={16} />
            </button>
            {isOwner && !editing ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className={cn(
                  BANNER_BUTTON_CLASS,
                  "right-2 gap-2 px-2.5 text-body font-[500]",
                )}
              >
                <PenSharpFillIcon width={12} height={12} />
                {t("profile.edit_profile")}
              </button>
            ) : null}
            {isOwner && editing ? (
              <div className="absolute top-2 right-2 z-10 flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={catalogOpen}
                  onClick={() => setCatalogOpen((open) => !open)}
                  className={cn(
                    BANNER_BUTTON_CLASS,
                    "static gap-1.5 px-2.5 text-body font-[500]",
                    catalogOpen && "bg-white text-black hover:bg-white/90",
                  )}
                >
                  <SquaresIcon width={13} height={13} />
                  {t("profile.modules_title")}
                </button>
                <label
                  aria-label={
                    view?.user.bannerUrl
                      ? t("profile.banner_change")
                      : t("profile.banner_add")
                  }
                  className={cn(
                    BANNER_BUTTON_CLASS,
                    "static w-7",
                    banner.busy && "pointer-events-none opacity-60",
                  )}
                >
                  <ImageIcon width={14} height={14} />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    disabled={banner.busy}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void banner.upload(file);
                    }}
                  />
                </label>
                {view?.user.bannerUrl ? (
                  <button
                    type="button"
                    aria-label={t("profile.banner_remove")}
                    disabled={banner.busy}
                    onClick={() => void banner.remove()}
                    className={cn(BANNER_BUTTON_CLASS, "static w-7")}
                  >
                    <CloseLargeIcon width={12} height={12} />
                  </button>
                ) : null}
                <span aria-hidden className="mx-0.5 h-4 w-px bg-white/15" />
                <button
                  type="button"
                  onClick={() => guard(stopEditing)}
                  className={cn(
                    BANNER_BUTTON_CLASS,
                    "static px-2.5 text-body font-[500]",
                  )}
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="button"
                  disabled={!editor.dirty || editor.saving}
                  onClick={() => void save()}
                  className={cn(
                    BANNER_BUTTON_CLASS,
                    "static bg-white px-3 text-body font-[600] text-black hover:bg-white/90 disabled:cursor-default disabled:bg-white/25 disabled:text-white/60",
                  )}
                >
                  {editor.saving ? t("profile.saving") : t("profile.save")}
                </button>
              </div>
            ) : null}

            {view ? (
              <div className="relative flex flex-col gap-5 px-5 pt-[170px] pb-5">
                <div className="grid grid-cols-[minmax(0,467fr)_minmax(0,425fr)] items-center gap-x-6 gap-y-2">
                  <ProfileIdentity user={view.user} />
                  <ProfileActions />
                  <ProfileAbout bio={view.user.bio} />
                  <ProfileSocials
                    telegramHandle={view.user.telegramHandle}
                    discord={view.user.discord}
                    onDiscord={
                      isOwner && !profileSource.local
                        ? () => setDiscordOpen(true)
                        : undefined
                    }
                  />
                </div>
                <ProfileGrid
                  ref={attachGrid}
                  items={items}
                  scale={scale}
                  editable={inEditor && editor.ready}
                  ghostKey={live?.over === "grid" ? live.item.card.key : null}
                  liftedKey={focusedCard?.key ?? null}
                  onCardPointerDown={startCardDrag}
                  onCardResize={editor.resize}
                  onCardEdit={openFocus}
                  resizeLabel={t("profile.resize_card")}
                  editLabel={t("profile.edit_module")}
                />
              </div>
            ) : (
              <div className="h-[420px]" />
            )}
          </div>
        </div>

        {focusedCard && lift ? (
          <ModuleFocus
            key={lift.key}
            card={focusedCard}
            content={contentFor(focusedCard)}
            sheet={
              focusedInfo ? (
                <ModuleSheet
                  card={focusedCard}
                  info={focusedInfo}
                  onChange={(change) => editor.change(focusedCard.key, change)}
                  onResize={(w, h) => editor.resize(focusedCard.key, w, h)}
                  onRemove={() => {
                    setLift(null);
                    editor.remove(focusedCard.key);
                  }}
                  onDone={closeFocus}
                />
              ) : null
            }
            origin={lift.origin}
            closing={lift.closing}
            onDismiss={closeFocus}
            onClosed={finishFocus}
          />
        ) : null}

        <AnimatePresence>
          {inEditor && catalogOpen ? (
            <motion.div
              key="profile-catalog"
              initial={{ opacity: 0, x: 40, filter: "blur(8px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: 40, filter: "blur(8px)" }}
              transition={LAYOUT_TRANSITION}
              className="absolute top-0 bottom-0 flex min-h-[520px]"
              style={{ left: `calc(100% + ${PANELS_GAP}px)` }}
            >
              <div
                className="flex h-full min-h-0"
                style={{
                  opacity: sheetOpen ? 0 : 1,
                  transform: sheetOpen ? "translateX(24px)" : "none",
                  transition:
                    "opacity 420ms cubic-bezier(0.22, 1, 0.36, 1), transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                <ProfileEditorPanel
                  ref={panelRef}
                  editor={editor}
                  removeTarget={
                    live?.over === "panel" && live.item.source === "grid"
                  }
                  draggingType={
                    live?.item.source === "inventory"
                      ? live.item.card.type
                      : null
                  }
                  onPreviewPointerDown={startPreviewDrag}
                />
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>

      {live && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={drag.floatingRef}
              className="pointer-events-none fixed top-0 left-0 z-[9999] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.45)] will-change-transform"
              style={{
                width: live.width,
                height: live.height,
                borderRadius:
                  (CARD_RADIUS * live.width) / designWidth(live.item.card.w),
              }}
            >
              <div
                style={{
                  width: designWidth(live.item.card.w),
                  height: designHeight(live.item.card.h),
                  zoom: live.width / designWidth(live.item.card.w),
                }}
              >
                {contentFor(live.item.card)}
              </div>
            </div>,
            document.body,
          )
        : null}

      <UnsavedChangesDialog
        open={pending !== null}
        onKeepEditing={() => setPending(null)}
        onDiscard={() => {
          const action = pending;
          setPending(null);
          editor.discard();
          action?.();
        }}
      />
      {view && isOwner ? (
        <DiscordConnectDialog
          open={discordOpen}
          connected={view.user.discord}
          badges={view.user.badges}
          onClose={() => setDiscordOpen(false)}
          onChanged={() => void reload()}
        />
      ) : null}
    </Dialog>
  );
}

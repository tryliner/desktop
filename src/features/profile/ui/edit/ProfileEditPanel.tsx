import type { ReactNode } from "react";
import {
  CameraLine,
  Delete2Line,
  CheckCircleFill,
  DiscordLine,
  LockLine,
  PicLine,
  TelegramLine,
} from "@mingcute/react";
import type { ProfileActivitySettings, ProfileDiscord } from "@/shared/api";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { ToggleSwitch, UserAvatar } from "@/shared/ui";
import type { UsernameStatus } from "@/features/auth";
import {
  BIO_MAX,
  DISPLAY_NAME_MAX,
  LINK_MAX,
  type ProfileDraft,
  type ProfileDraftError,
} from "../../model/profileDraft";
import type { ProfileNameFont, ProfileTheme } from "../../model/types";
import { ModuleCard } from "../modules/ModuleCard";
import { NAME_FONT_CLASS } from "../ProfileIdentity";
import { Press } from "./Press";
import ThemeModule from "./ThemeModule";

export const EDIT_PANEL_WIDTH = 360;

const NAME_FONTS = Object.keys(NAME_FONT_CLASS) as ProfileNameFont[];

const PILL_CLASS = "h-7 rounded-control px-2.5 text-body";
const ICON_PILL_CLASS = "size-7 rounded-control";
const SPRING = { type: "spring", stiffness: 320, damping: 26 } as const;

/** a field plate, shaped like the social links on the profile; focus only deepens the fill */
const PLATE_CLASS =
  "flex min-w-0 cursor-text rounded-item bg-fill transition-colors duration-150 hover:bg-fill-hover focus-within:bg-fill-strong";

const BARE_INPUT_CLASS =
  "w-full min-w-0 border-0 bg-transparent p-0 text-label font-[600] text-text-primary outline-none placeholder:font-[500] placeholder:text-text-tertiary";

interface ProfileEditPanelProps {
  draft: ProfileDraft;
  errors: ProfileDraftError[];
  usernameStatus: UsernameStatus;
  saving: boolean;
  canSave: boolean;
  onChange: (patch: Partial<ProfileDraft>) => void;
  onPickAvatar: () => void;
  onPickBanner: () => void;
  onCancel: () => void;
  onSave: () => void;
  /** the banner needs Plus */
  bannerLocked?: boolean;
  /** the colour theme needs Plus */
  themeLocked?: boolean;
  /** the Discord account connected through OAuth; undefined while unknown */
  discord?: ProfileDiscord | null;
  /** opens the Discord OAuth page; absent: connecting is not possible here */
  onConnectDiscord?: () => void;
  /** the activity settings, saved as they are switched (not with the editor's Save) */
  activity?: ProfileActivitySettings | null;
  onActivityChange?: (activity: ProfileActivitySettings) => void;
}

export default function ProfileEditPanel({
  draft,
  errors,
  usernameStatus,
  saving,
  canSave,
  onChange,
  onPickAvatar,
  onPickBanner,
  onCancel,
  onSave,
  bannerLocked = false,
  themeLocked = false,
  discord,
  onConnectDiscord,
  activity,
  onActivityChange,
}: ProfileEditPanelProps) {
  const { t } = useTranslation();
  const nameError = errors.includes("display_name_empty")
    ? t("profile.edit.display_name_empty")
    : null;
  const usernameError = errors.includes("username_invalid")
    ? t("profile.edit.username_invalid")
    : usernameStatus === "taken"
      ? t("profile.edit.username_taken")
      : null;
  const usernameHint =
    usernameStatus === "checking"
      ? t("profile.edit.username_checking")
      : usernameStatus === "available"
        ? t("profile.edit.username_available")
        : null;

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave) onSave();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-3 [&>*]:shrink-0">
        <MediaHeader
          draft={draft}
          bannerLocked={bannerLocked}
          onPickAvatar={onPickAvatar}
          onPickBanner={onPickBanner}
          onRemoveAvatar={() => onChange({ avatarUrl: null })}
          onRemoveBanner={() => onChange({ bannerUrl: null })}
        />

        <ModuleCard title={t("profile.edit.section_about")}>
          <Field
            label={t("profile.edit.display_name")}
            counter={`${draft.displayName.length}/${DISPLAY_NAME_MAX}`}
            note={nameError}
            error
          >
            <input
              value={draft.displayName}
              maxLength={DISPLAY_NAME_MAX}
              aria-invalid={Boolean(nameError)}
              onChange={(event) =>
                onChange({ displayName: event.target.value })
              }
              className={BARE_INPUT_CLASS}
            />
          </Field>
          <Field
            label={t("profile.edit.username")}
            note={usernameError ?? usernameHint}
            error={Boolean(usernameError)}
          >
            <span className="flex items-center gap-0.5">
              <span className="text-label font-[600] text-text-tertiary">
                @
              </span>
              <input
                value={draft.username}
                maxLength={30}
                aria-invalid={Boolean(usernameError)}
                autoCapitalize="off"
                spellCheck={false}
                onChange={(event) =>
                  onChange({ username: event.target.value.toLowerCase() })
                }
                className={BARE_INPUT_CLASS}
              />
            </span>
          </Field>
          <Field
            label={t("profile.edit.bio")}
            counter={`${draft.bio.length}/${BIO_MAX}`}
          >
            <textarea
              value={draft.bio}
              maxLength={BIO_MAX}
              rows={3}
              placeholder={t("profile.no_bio")}
              onChange={(event) => onChange({ bio: event.target.value })}
              className={cn(
                BARE_INPUT_CLASS,
                "resize-none font-[500] leading-[1.3]",
              )}
            />
          </Field>
        </ModuleCard>

        <ModuleCard title={t("profile.edit.name_font")}>
          <div className="grid grid-cols-2 gap-2">
            {NAME_FONTS.map((font) => {
              const active = draft.nameFont === font;
              return (
                <motion.button
                  key={font}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ nameFont: font })}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING}
                  className={cn(
                    "relative isolate flex h-12 min-w-0 cursor-pointer items-center overflow-hidden rounded-item border-0 bg-fill px-3 text-[20px] leading-none transition-colors duration-150",
                    active
                      ? "text-btn-primary-text"
                      : "text-text-secondary hover:bg-fill-hover hover:text-text-primary",
                    NAME_FONT_CLASS[font],
                  )}
                >
                  {active ? (
                    // one filled highlight that slides to the picked tile
                    <motion.span
                      layoutId="profile-font-highlight"
                      transition={SPRING}
                      className="absolute inset-0 -z-10 rounded-item bg-btn-primary-bg"
                    />
                  ) : null}
                  <span className="truncate pb-0.5">
                    {draft.displayName.trim() || "Liner"}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </ModuleCard>

        <ThemeModule
          locked={themeLocked}
          theme={draft.theme}
          onChange={(theme) => onChange({ theme })}
        />

        <ModuleCard title={t("profile.edit.section_integrations")}>
          <LinkPlate
            icon={<TelegramLine size={20} />}
            value={draft.links.telegram}
            placeholder={t("profile.edit.telegram_placeholder")}
            onChange={(telegram) =>
              onChange({ links: { ...draft.links, telegram } })
            }
          />
          <DiscordPlate discord={discord} onConnect={onConnectDiscord} />
        </ModuleCard>

        {activity && onActivityChange ? (
          <ModuleCard title={t("profile.edit.section_privacy")}>
            <SwitchPlate
              title={t("profile.edit.activity_history")}
              description={t("profile.edit.activity_history_hint")}
              checked={activity.listeningHistory}
              onChange={(listeningHistory) =>
                onActivityChange({ ...activity, listeningHistory })
              }
            />
            <SwitchPlate
              title={t("profile.edit.activity_now_playing")}
              description={t("profile.edit.activity_now_playing_hint")}
              checked={activity.nowPlaying}
              onChange={(nowPlaying) =>
                onActivityChange({ ...activity, nowPlaying })
              }
            />
          </ModuleCard>
        ) : null}
      </div>

      <div className="flex gap-2 px-3 pt-1 pb-3">
        <Press
          tone="strong"
          onClick={onCancel}
          disabled={saving}
          className="h-11 flex-1 rounded-item text-label"
        >
          {t("common.cancel")}
        </Press>
        <Press
          type="submit"
          tone="primary"
          disabled={!canSave}
          animate={{ opacity: canSave || saving ? 1 : 0.4 }}
          className="h-11 flex-1 rounded-item text-label"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {saving ? (
              <motion.span
                key="saving"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="inline-block size-4 rounded-full border-2 border-current border-t-transparent animate-spin"
              />
            ) : (
              <motion.span
                key="save"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
              >
                {t("profile.edit.save")}
              </motion.span>
            )}
          </AnimatePresence>
        </Press>
      </div>
    </form>
  );
}

/**
 * no banner yet: a soft fill (the profile's two colours once a theme is picked), a dot grid and a
 * picture icon that lights up on hover, fading out towards the avatar like a real banner
 */
function BannerPlaceholder({ theme }: { theme: ProfileTheme | null }) {
  return (
    <span className="absolute inset-0 [mask-image:linear-gradient(to_bottom,#000_35%,transparent)]">
      <span
        className="absolute inset-0 bg-fill"
        style={
          theme
            ? {
                backgroundImage: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
                opacity: 0.35,
              }
            : undefined
        }
      />
      <span className="absolute inset-0 bg-[radial-gradient(var(--border-white-alpha-14)_1px,transparent_1px)] [background-size:12px_12px]" />
      <span className="absolute inset-x-0 top-0 flex h-[76px] items-center justify-center">
        <span className="flex size-9 items-center justify-center rounded-full bg-fill text-text-tertiary transition-colors duration-150 group-hover:bg-fill-hover group-hover:text-text-primary group-focus-visible:text-text-primary">
          <PicLine size={18} />
        </span>
      </span>
    </span>
  );
}

interface MediaHeaderProps {
  draft: ProfileDraft;
  bannerLocked: boolean;
  onPickAvatar: () => void;
  onPickBanner: () => void;
  onRemoveAvatar: () => void;
  onRemoveBanner: () => void;
}

/** a small copy of the profile head: banner fading out, avatar sitting on it */
function MediaHeader({
  draft,
  bannerLocked,
  onPickAvatar,
  onPickBanner,
  onRemoveAvatar,
  onRemoveBanner,
}: MediaHeaderProps) {
  const { t } = useTranslation();

  return (
    <section className="relative isolate overflow-hidden rounded-item bg-fill-subtle">
      <button
        type="button"
        onClick={onPickBanner}
        aria-label={
          draft.bannerUrl
            ? t("profile.edit.change_banner")
            : t("profile.edit.add_banner")
        }
        className="group relative block h-[112px] w-full cursor-pointer overflow-hidden border-0 bg-transparent p-0"
      >
        {draft.bannerUrl ? (
          <img
            src={draft.bannerUrl}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover [mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.85),transparent)]"
          />
        ) : (
          <BannerPlaceholder theme={draft.theme} />
        )}
      </button>

      <div className="absolute top-2 right-2 z-10 flex gap-1.5">
        <AnimatePresence initial={false}>
          {draft.bannerUrl ? (
            <motion.span
              key="remove-banner"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={SPRING}
            >
              <Press
                tone="solid"
                onClick={onRemoveBanner}
                aria-label={t("profile.edit.remove_banner")}
                title={t("profile.edit.remove_banner")}
                className={ICON_PILL_CLASS}
              >
                <Delete2Line size={14} />
              </Press>
            </motion.span>
          ) : null}
        </AnimatePresence>
        <Press tone="solid" onClick={onPickBanner} className={PILL_CLASS}>
          {bannerLocked ? <LockLine size={14} /> : <PicLine size={14} />}
          {draft.bannerUrl
            ? t("profile.edit.change_banner")
            : t("profile.edit.add_banner")}
          {bannerLocked ? (
            <span className="rounded-[5px] bg-btn-primary-bg px-1 text-[10px] leading-[14px] font-[700] tracking-[0.04em] text-btn-primary-text uppercase">
              Plus
            </span>
          ) : null}
        </Press>
      </div>

      <div className="relative -mt-9 flex items-end gap-3 px-3 pb-3">
        <motion.button
          type="button"
          onClick={onPickAvatar}
          aria-label={t("profile.edit.change_avatar")}
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          className="group relative shrink-0 cursor-pointer rounded-item border-0 bg-transparent p-0"
        >
          <UserAvatar user={draft} size={64} className="border-0 bg-bg-panel" />
          <span className="absolute inset-0 flex items-center justify-center rounded-item bg-black/45 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
            <CameraLine size={20} />
          </span>
        </motion.button>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 pb-0.5">
          <div className="flex gap-1.5">
            <Press tone="strong" onClick={onPickAvatar} className={PILL_CLASS}>
              <CameraLine size={14} />
              {t("profile.edit.change_avatar")}
            </Press>
            <AnimatePresence initial={false}>
              {draft.avatarUrl ? (
                <motion.span
                  key="remove-avatar"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={SPRING}
                >
                  <Press
                    tone="strong"
                    onClick={onRemoveAvatar}
                    aria-label={t("common.remove")}
                    title={t("common.remove")}
                    className={ICON_PILL_CLASS}
                  >
                    <Delete2Line size={14} />
                  </Press>
                </motion.span>
              ) : null}
            </AnimatePresence>
          </div>
          <span className="truncate text-caption text-text-tertiary">
            {t("profile.edit.image_hint")}
          </span>
        </div>
      </div>
    </section>
  );
}

interface FieldProps {
  label: string;
  counter?: string;
  note?: string | null;
  error?: boolean;
  children: ReactNode;
}

function Field({ label, counter, note, error, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label className={cn(PLATE_CLASS, "flex-col gap-1 px-3 py-2")}>
        <span className="flex items-center justify-between gap-2 text-caption tracking-[0.02em] text-text-secondary">
          {label}
          {counter ? (
            <span className="text-text-tertiary tabular-nums">{counter}</span>
          ) : null}
        </span>
        {children}
      </label>
      {note ? (
        <span
          className={cn(
            "px-1 text-caption",
            error ? "text-accent-primary" : "text-text-tertiary",
          )}
        >
          {note}
        </span>
      ) : null}
    </div>
  );
}

interface LinkPlateProps {
  icon: ReactNode;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}

function LinkPlate({ icon, value, placeholder, onChange }: LinkPlateProps) {
  return (
    <label className={cn(PLATE_CLASS, "h-11 items-center gap-2.5 p-1.5 pr-3")}>
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-control bg-fill transition-colors duration-150",
          value.trim() ? "text-text-primary" : "text-text-tertiary",
        )}
      >
        {icon}
      </span>
      <input
        value={value}
        maxLength={LINK_MAX}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          BARE_INPUT_CLASS,
          "text-text-secondary focus:text-text-primary",
        )}
      />
    </label>
  );
}

interface DiscordPlateProps {
  discord?: ProfileDiscord | null;
  onConnect?: () => void;
}

/**
 * Discord is proven with OAuth, never typed: the plate shows the connected account, or a
 * button that opens Discord's page in the browser.
 */
function DiscordPlate({ discord, onConnect }: DiscordPlateProps) {
  const { t } = useTranslation();

  return (
    <div className="flex h-11 min-w-0 items-center gap-2.5 rounded-item bg-fill p-1.5 pr-1.5">
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-control bg-fill",
          discord ? "text-text-primary" : "text-text-tertiary",
        )}
      >
        <DiscordLine size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        {discord ? (
          <>
            <span className="truncate text-label font-[600] text-text-primary">
              @{discord.username}
            </span>
            <span className="flex items-center gap-1 truncate text-caption text-text-secondary">
              <CheckCircleFill size={11} className="shrink-0" />
              {t("profile.edit.discord_connected")}
            </span>
          </>
        ) : (
          <span className="truncate text-label font-[500] text-text-tertiary">
            {t("profile.edit.discord_not_connected")}
          </span>
        )}
      </span>
      {onConnect ? (
        <Press
          tone={discord ? "strong" : "primary"}
          onClick={onConnect}
          className="h-8 shrink-0 rounded-control px-3 text-body"
        >
          {discord
            ? t("profile.edit.discord_reconnect")
            : t("profile.edit.discord_connect")}
        </Press>
      ) : null}
    </div>
  );
}

interface SwitchPlateProps {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** a filled plate with a title, a hint and a switch, like the link plates above it */
function SwitchPlate({
  title,
  description,
  checked,
  onChange,
}: SwitchPlateProps) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-item bg-fill px-3 py-2.5">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
        <span className="text-label font-[600] text-text-primary">{title}</span>
        <span className="text-caption text-text-tertiary">{description}</span>
      </span>
      <ToggleSwitch checked={checked} onChange={onChange} ariaLabel={title} />
    </div>
  );
}

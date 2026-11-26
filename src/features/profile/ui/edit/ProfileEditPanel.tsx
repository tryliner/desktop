import type { ReactNode } from "react";
import {
  CameraLine,
  Delete2Line,
  CheckCircleFill,
  DiscordLine,
} from "@mingcute/react";
import type { ProfileDiscord } from "@/shared/api";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { ToggleSwitch, UserAvatar } from "@/shared/ui";
import type { UsernameStatus } from "@/features/auth";
import {
  BIO_MAX,
  DISPLAY_NAME_MAX,
  type ProfileDraft,
  type ProfileDraftError,
} from "../../model/profileDraft";
import { MODULE_SURFACE, ModuleCard } from "../modules/ModuleCard";
import { Press } from "./Press";

export const EDIT_PANEL_WIDTH = 360;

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
  onCancel: () => void;
  onSave: () => void;
  /** the Discord account connected through OAuth; undefined while unknown */
  discord?: ProfileDiscord | null;
  /** opens the Discord OAuth page; absent: connecting is not possible here */
  onConnectDiscord?: () => void;
  /** whether visitors see what is playing; undefined while unknown (the switch hides) */
  nowPlayingShared?: boolean;
  onNowPlayingSharedChange?: (shared: boolean) => void;
}

export default function ProfileEditPanel({
  draft,
  errors,
  usernameStatus,
  saving,
  canSave,
  onChange,
  onPickAvatar,
  onCancel,
  onSave,
  discord,
  onConnectDiscord,
  nowPlayingShared,
  onNowPlayingSharedChange,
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
          onPickAvatar={onPickAvatar}
          onRemoveAvatar={() => onChange({ avatarUrl: null })}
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
            success={!usernameError && usernameStatus === "available"}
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

        <ModuleCard title={t("profile.edit.section_integrations")}>
          <DiscordPlate discord={discord} onConnect={onConnectDiscord} />
        </ModuleCard>

        {nowPlayingShared !== undefined && onNowPlayingSharedChange ? (
          <ModuleCard title={t("profile.edit.section_privacy")}>
            <SharePlate
              label={t("profile.edit.share_now_playing")}
              hint={t("profile.edit.share_now_playing_hint")}
              checked={nowPlayingShared}
              onChange={onNowPlayingSharedChange}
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

interface MediaHeaderProps {
  draft: ProfileDraft;
  onPickAvatar: () => void;
  onRemoveAvatar: () => void;
}

/** the avatar card at the top of the editor */
function MediaHeader({
  draft,
  onPickAvatar,
  onRemoveAvatar,
}: MediaHeaderProps) {
  const { t } = useTranslation();

  return (
    <section
      className={cn(
        "relative isolate overflow-hidden rounded-item",
        MODULE_SURFACE,
      )}
    >
      <div className="relative flex items-end gap-3 p-3">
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
  success?: boolean;
  children: ReactNode;
}

function Field({ label, counter, note, error, success, children }: FieldProps) {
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
            error
              ? "text-red-500 dark:text-red-400"
              : success
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-text-tertiary",
          )}
        >
          {note}
        </span>
      ) : null}
    </div>
  );
}

interface SharePlateProps {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** a setting that applies at once, not with Save: the plate and its switch */
function SharePlate({ label, hint, checked, onChange }: SharePlateProps) {
  return (
    <div className="flex min-h-11 min-w-0 items-center gap-3 rounded-item bg-fill px-3 py-2">
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate text-label font-[600] text-text-primary">
          {label}
        </span>
        <span className="text-caption text-text-secondary">{hint}</span>
      </span>
      <ToggleSwitch checked={checked} onChange={onChange} ariaLabel={label} />
    </div>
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

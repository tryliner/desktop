import { AnimatePresence, motion } from "framer-motion";
import { PicLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import Dialog from "@/shared/ui/Dialog";
import { PANEL_GLASS_CLASS } from "@/shared/ui/Panel";
import type { ProfileActivitySettings, ProfileDiscord } from "@/shared/api";
import type { AddableModule } from "./modules/HiddenModules";
import { ProfileModulesStatus } from "./modules/ProfileModulesStatus";
import type { ProfileLoadStatus } from "../api/useMyProfile";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import type { ProfileCard } from "../model/types";
import { PROFILE_VEIL_CLASS, themedCardStyle } from "../lib/profileTheme";
import { ProfileAbout, ProfileIdentity } from "./ProfileIdentity";
import { ProfileActions, ProfileSocials } from "./ProfileActions";
import { ProfileModules } from "./modules/ProfileModules";
import ProfileEditPanel, { EDIT_PANEL_WIDTH } from "./edit/ProfileEditPanel";
import {
  useProfileEditor,
  type ProfileSaveHandler,
} from "./edit/useProfileEditor";
import CloseLargeIcon from "~icons/carbon/close-large";
import PenSharpFillIcon from "~icons/keyline-icons/pen-sharp-fill";

const MODAL_WIDTH = 820;
const CARD_GAP = 12;

const CARD_BASE_CLASS =
  "min-h-0 !rounded-[16px] shadow-[0_24px_80px_rgba(0,0,0,0.35)]";
/** only the profile card wears a border; with a theme it turns into the gradient */
const PROFILE_CARD_CLASS = cn(
  PANEL_GLASS_CLASS,
  CARD_BASE_CLASS,
  "border-2 border-black/10 dark:border-white/10",
);
const THEMED_CARD_CLASS = cn(
  CARD_BASE_CLASS,
  PROFILE_VEIL_CLASS,
  "border-2 border-transparent",
);
const EDITOR_CARD_CLASS = cn(PANEL_GLASS_CLASS, CARD_BASE_CLASS);
const EASE = [0.22, 1, 0.36, 1] as const;

const BANNER_BUTTON_CLASS =
  "absolute top-2 z-10 flex h-7 cursor-pointer items-center justify-center rounded-control border-0 bg-bg-glass text-text-primary backdrop-blur-[4px] transition-colors duration-150 hover:bg-fill-strong active:scale-95";

export interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profile: ProfileCard;
  isOwner?: boolean;
  /** owner saved the edit panel; throw to keep it open and show an error */
  onSaveProfile?: ProfileSaveHandler;
  /** the owner has no Plus, so the banner cannot be changed */
  bannerLocked?: boolean;
  /** the owner has no Plus, so the colour theme cannot be set */
  themeLocked?: boolean;
  /** the owner's Discord connection for the editor; undefined while unknown */
  discord?: ProfileDiscord | null;
  /** opens Discord's OAuth page to connect the account */
  onConnectDiscord?: () => void;
  /** reads an api card again, for one that could not be read */
  onRetryModule?: (moduleId: string) => Promise<void> | void;
  /** module types the owner can add under the hidden section */
  addableModules?: AddableModule[];
  onAddModule?: (type: AddableModule["type"]) => void;
  /** loading the modules from the api; absent for a profile whose modules are given (fixtures) */
  modulesStatus?: ProfileLoadStatus;
  onRetryProfile?: () => void;
  /** the owner's menu of each card (settings, hide, remove) */
  cardMenu?: (key: string) => DropdownMenuItem[];
  /** opens what fills an empty card, when the owner fills it by hand */
  onConfigureModule?: (key: string) => (() => void) | undefined;
  /** who sees the history modules and the now playing; null while unknown, absent to hide the switches */
  activity?: ProfileActivitySettings | null;
  onActivityChange?: (activity: ProfileActivitySettings) => void;
  onShare?: () => void;
  onJam?: () => void;
  onStats?: () => void;
  onModuleLayoutChange?: (layout: string[][]) => void;
}

export default function ProfileModal({
  open,
  onClose,
  profile,
  isOwner,
  onSaveProfile,
  bannerLocked,
  themeLocked,
  discord,
  onConnectDiscord,
  onRetryModule,
  addableModules,
  onAddModule,
  cardMenu,
  onConfigureModule,
  modulesStatus,
  onRetryProfile,
  activity,
  onActivityChange,
  onShare,
  onJam,
  onStats,
  onModuleLayoutChange,
}: ProfileModalProps) {
  const { t } = useTranslation();
  const editor = useProfileEditor(profile, onSaveProfile, { bannerLocked });
  const { editing } = editor;
  const shown = editor.preview;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        // escape / backdrop leave the editor first, a second press closes the profile
        if (editing) editor.cancel();
        else onClose();
      }}
      maxWidth={
        editing ? MODAL_WIDTH + EDIT_PANEL_WIDTH + CARD_GAP : MODAL_WIDTH
      }
      backdropClassName="bg-black/30 backdrop-blur-[11px]"
      // the dialog is only a frame here: the profile and the editor are two cards inside it
      className="!overflow-visible !rounded-none !bg-transparent p-0 !shadow-none !backdrop-blur-none !backdrop-saturate-100 transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      <div className="flex min-h-0 flex-1 items-stretch">
        <div
          className={cn(
            shown.theme ? THEMED_CARD_CLASS : PROFILE_CARD_CLASS,
            "relative min-w-0 flex-1 overflow-y-auto",
          )}
          style={shown.theme ? themedCardStyle(shown.theme) : undefined}
        >
          {shown.bannerUrl ? (
            <img
              src={shown.bannerUrl}
              alt=""
              draggable={false}
              className="pointer-events-none absolute inset-x-0 top-0 h-52 w-full object-cover select-none [mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.8),transparent_200px)]"
            />
          ) : null}

          {editing ? (
            <button
              type="button"
              onClick={editor.pickBanner}
              className="group absolute inset-x-0 top-0 z-[5] flex h-[150px] cursor-pointer items-center justify-center border-0 bg-transparent p-0"
            >
              <span
                className={cn(
                  "flex items-center gap-2 rounded-control bg-bg-elevated px-3 py-1.5 text-body font-[500] text-text-primary shadow-[0_4px_16px_rgba(0,0,0,0.25)] transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100",
                  shown.bannerUrl ? "opacity-0" : "opacity-80",
                )}
              >
                <PicLine size={16} />
                {shown.bannerUrl
                  ? t("profile.edit.change_banner")
                  : t("profile.edit.add_banner")}
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                aria-label={t("common.close")}
                onClick={onClose}
                className={cn(BANNER_BUTTON_CLASS, "left-2 w-7")}
              >
                <CloseLargeIcon width={16} height={16} />
              </button>

              {isOwner ? (
                <button
                  type="button"
                  onClick={editor.start}
                  className={cn(
                    BANNER_BUTTON_CLASS,
                    "right-2 gap-2 px-2.5 text-body font-[500]",
                  )}
                >
                  <PenSharpFillIcon width={12} height={12} />
                  {t("profile.edit_profile")}
                </button>
              ) : null}
            </>
          )}

          <div className="relative flex flex-col gap-5 px-5 pt-[170px] pb-5">
            <div className="grid grid-cols-[minmax(0,467fr)_minmax(0,425fr)] items-center gap-x-6 gap-y-2">
              <ProfileIdentity
                profile={shown}
                onPickAvatar={editing ? editor.pickAvatar : undefined}
              />
              <ProfileActions
                onShare={onShare}
                onJam={onJam}
                onStats={onStats}
              />
              <ProfileAbout bio={shown.bio} friends={shown.friends} />
              {shown.links ? <ProfileSocials links={shown.links} /> : null}
            </div>

            {modulesStatus && modulesStatus !== "ready" ? (
              <ProfileModulesStatus
                status={modulesStatus}
                onRetry={
                  modulesStatus === "loading" ? undefined : onRetryProfile
                }
              />
            ) : shown.modules?.length ? (
              <ProfileModules
                modules={shown.modules}
                layout={shown.moduleLayout}
                editable={isOwner && !editing}
                onLayoutChange={onModuleLayoutChange}
                onRetryModule={isOwner ? onRetryModule : undefined}
                addable={addableModules}
                onAddModule={onAddModule}
                cardMenu={isOwner ? cardMenu : undefined}
                onConfigure={isOwner ? onConfigureModule : undefined}
              />
            ) : null}
          </div>
        </div>

        <AnimatePresence initial={false}>
          {editing && editor.draft ? (
            <motion.aside
              key="profile-editor"
              // the slot grows to push the profile left, the card glides in beside it
              initial={{ width: 0 }}
              animate={{ width: EDIT_PANEL_WIDTH + CARD_GAP }}
              exit={{ width: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="flex min-h-0 shrink-0 justify-start"
              style={{ paddingLeft: CARD_GAP }}
            >
              <motion.div
                initial={{ opacity: 0, x: 24, filter: "blur(4px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: 24, filter: "blur(4px)" }}
                transition={{ duration: 0.3, ease: EASE }}
                className={cn(
                  EDITOR_CARD_CLASS,
                  "flex flex-col overflow-hidden",
                )}
                style={{ width: EDIT_PANEL_WIDTH, minWidth: EDIT_PANEL_WIDTH }}
              >
                <ProfileEditPanel
                  draft={editor.draft}
                  errors={editor.errors}
                  usernameStatus={editor.usernameStatus}
                  saving={editor.saving}
                  canSave={editor.canSave}
                  onChange={editor.change}
                  onPickAvatar={editor.pickAvatar}
                  onPickBanner={editor.pickBanner}
                  onCancel={editor.cancel}
                  onSave={() => void editor.save()}
                  bannerLocked={editor.bannerLocked}
                  themeLocked={themeLocked}
                  discord={discord}
                  onConnectDiscord={onConnectDiscord}
                  activity={activity}
                  onActivityChange={onActivityChange}
                />
              </motion.div>
            </motion.aside>
          ) : null}
        </AnimatePresence>
      </div>
      {editor.fileInput}
    </Dialog>
  );
}

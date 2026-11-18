import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import Dialog from "@/shared/ui/Dialog";
import { PANEL_GLASS_CLASS } from "@/shared/ui/Panel";
import type { ProfileActivitySettings, ProfileDiscord } from "@/shared/api";
import { ProfileModulesStatus } from "./modules/ProfileModulesStatus";
import type { ProfileLoadStatus } from "../api/useMyProfile";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import type { ProfileCard } from "../model/types";
import { ProfileAbout, ProfileIdentity } from "./ProfileIdentity";
import { ProfileActions, ProfileSocials } from "./ProfileActions";
import { LeaveProfileProvider } from "./modules/ProfileLinks";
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
const PROFILE_CARD_CLASS = cn(
  PANEL_GLASS_CLASS,
  CARD_BASE_CLASS,
  "border-2 border-black/10 dark:border-white/10",
);
const EDITOR_CARD_CLASS = cn(PANEL_GLASS_CLASS, CARD_BASE_CLASS);
const EASE = [0.22, 1, 0.36, 1] as const;

const HEADER_BUTTON_CLASS =
  "absolute top-2 z-10 flex h-7 cursor-pointer items-center justify-center rounded-control border-0 bg-bg-glass text-text-primary backdrop-blur-[4px] transition-colors duration-150 hover:bg-fill-strong active:scale-95";

export interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profile: ProfileCard;
  isOwner?: boolean;
  /** owner saved the edit panel; throw to keep it open and show an error */
  onSaveProfile?: ProfileSaveHandler;
  /** the owner's Discord connection for the editor; undefined while unknown */
  discord?: ProfileDiscord | null;
  /** opens Discord's OAuth page to connect the account */
  onConnectDiscord?: () => void;
  /** reads an api card again, for one that could not be read */
  onRetryModule?: (moduleId: string) => Promise<void> | void;

  /** loading the modules from the api; absent for a profile whose modules are given (fixtures) */
  modulesStatus?: ProfileLoadStatus;
  onRetryProfile?: () => void;
  /** the owner's menu of each card (settings, hide or show) */
  cardMenu?: (key: string) => DropdownMenuItem[];
  /** opens what fills an empty card, when the owner fills it by hand */
  onConfigureModule?: (key: string) => (() => void) | undefined;
  /** who sees the history modules; null while unknown, absent to hide the switch */
  activity?: ProfileActivitySettings | null;
  onActivityChange?: (activity: ProfileActivitySettings) => void;
  onShare?: () => void;
  onStats?: () => void;
  onModuleLayoutChange?: (layout: string[][]) => void;
}

export default function ProfileModal({
  open,
  onClose,
  profile,
  isOwner,
  onSaveProfile,
  discord,
  onConnectDiscord,
  onRetryModule,
  cardMenu,
  onConfigureModule,
  modulesStatus,
  onRetryProfile,
  activity,
  onActivityChange,
  onShare,
  onStats,
  onModuleLayoutChange,
}: ProfileModalProps) {
  const { t } = useTranslation();
  const editor = useProfileEditor(profile, onSaveProfile);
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
            PROFILE_CARD_CLASS,
            "relative min-w-0 flex-1 overflow-y-auto",
          )}
        >
          {!editing ? (
            <>
              <button
                type="button"
                aria-label={t("common.close")}
                onClick={onClose}
                className={cn(HEADER_BUTTON_CLASS, "left-2 w-7")}
              >
                <CloseLargeIcon width={16} height={16} />
              </button>

              {isOwner ? (
                <button
                  type="button"
                  onClick={editor.start}
                  className={cn(
                    HEADER_BUTTON_CLASS,
                    "right-2 gap-2 px-2.5 text-body font-[500]",
                  )}
                >
                  <PenSharpFillIcon width={12} height={12} />
                  {t("profile.edit_profile")}
                </button>
              ) : null}
            </>
          ) : null}

          <div className="relative flex flex-col gap-5 px-5 pt-14 pb-5">
            <div className="grid grid-cols-[minmax(0,467fr)_minmax(0,425fr)] items-center gap-x-6 gap-y-2">
              <ProfileIdentity
                profile={shown}
                onPickAvatar={editing ? editor.pickAvatar : undefined}
              />
              <ProfileActions onShare={onShare} onStats={onStats} />
              <ProfileAbout bio={shown.bio} />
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
              <LeaveProfileProvider onLeave={onClose}>
                <ProfileModules
                  modules={shown.modules}
                  layout={shown.moduleLayout}
                  editable={isOwner && !editing}
                  onLayoutChange={onModuleLayoutChange}
                  onRetryModule={isOwner ? onRetryModule : undefined}
                  cardMenu={isOwner ? cardMenu : undefined}
                  onConfigure={isOwner ? onConfigureModule : undefined}
                />
              </LeaveProfileProvider>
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
                  onCancel={editor.cancel}
                  onSave={() => void editor.save()}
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

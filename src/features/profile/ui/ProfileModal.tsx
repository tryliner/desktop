import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LuLock } from "react-icons/lu";
import { cn } from "@/shared/lib";
import { useTranslation } from "@/languages";
import Dialog from "@/shared/ui/Dialog";
import type { ProfileDiscord } from "@/shared/api";
import { MODULE_SURFACE } from "./modules/ModuleCard";
import { ProfileModulesStatus } from "./modules/ProfileModulesStatus";
import type { ProfileLoadStatus } from "../api/useMyProfile";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import type {
  ProfileCard,
  ProfileFriends,
  ProfileFriendship,
} from "../model/types";
import type { FriendsTab } from "@/features/friends";
import { FriendMark } from "./FriendMark";
import { ProfileAbout, ProfileIdentity } from "./ProfileIdentity";
import { ProfileOwnerContext } from "./modules/profileOwner";
import { ProfileActions } from "./ProfileActions";
import { LeaveProfileProvider } from "./modules/ProfileLinks";
import { ProfileModules } from "./modules/ProfileModules";
import { useGlideHeight } from "./modules/useGlideHeight";
import ProfileEditPanel, { EDIT_PANEL_WIDTH } from "./edit/ProfileEditPanel";
import {
  useProfileEditor,
  type ProfileSaveHandler,
} from "./edit/useProfileEditor";

const MODAL_WIDTH = 820;
const CARD_GAP = 12;

const CARD_BASE_CLASS =
  "min-h-0 !rounded-[16px] shadow-[0_24px_80px_rgba(0,0,0,0.35)]";
const CARD_SURFACE_CLASS = "rounded-panel bg-[#eeeef1] dark:bg-[#161618]";
const PROFILE_CARD_CLASS = cn(CARD_SURFACE_CLASS, CARD_BASE_CLASS);
const EDITOR_CARD_CLASS = cn(CARD_SURFACE_CLASS, CARD_BASE_CLASS);
const EASE = [0.22, 1, 0.36, 1] as const;

export interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profile: ProfileCard;
  /** initial profile fetch in progress (e.g. opening another user's profile) */
  loading?: boolean;
  isOwner?: boolean;
  /** owner saved the edit panel; throw to keep it open and show an error */
  onSaveProfile?: ProfileSaveHandler;
  /** the owner's Discord connection for the editor; undefined while unknown */
  discord?: ProfileDiscord | null;
  /** opens Discord's OAuth page to connect the account */
  onConnectDiscord?: () => void;
  /** whether visitors see what the owner is playing, and the switch for it (owner only) */
  nowPlayingShared?: boolean;
  onNowPlayingSharedChange?: (shared: boolean) => void;
  /** reads an api card again, for one that could not be read */
  onRetryModule?: (moduleId: string) => Promise<void> | void;

  /** loading the modules from the api; absent for a profile whose modules are given (fixtures) */
  modulesStatus?: ProfileLoadStatus;
  onRetryProfile?: () => void;
  /** the owner's menu of each card (settings, hide or show) */
  cardMenu?: (key: string) => DropdownMenuItem[];
  /** opens what fills an empty card, when the owner fills it by hand */
  onConfigureModule?: (key: string) => (() => void) | undefined;
  onShare?: () => void;
  friends?: ProfileFriends;
  friendship?: ProfileFriendship;
  incomingRequests?: number;
  onOpenFriends?: (tab: FriendsTab) => void;
  onModuleLayoutChange?: (layout: string[][]) => void;
}

interface ProfileModulesStageProps {
  modulesStatus?: ProfileLoadStatus;
  onRetryProfile?: () => void;
  modules?: ProfileCard["modules"];
  layout?: ProfileCard["moduleLayout"];
  isOwner?: boolean;
  editing: boolean;
  onClose: () => void;
  onModuleLayoutChange?: (layout: string[][]) => void;
  onRetryModule?: (moduleId: string) => Promise<void> | void;
  cardMenu?: (key: string) => DropdownMenuItem[];
  onConfigureModule?: (key: string) => (() => void) | undefined;
}

function ProfileModulesStage({
  modulesStatus,
  onRetryProfile,
  modules,
  layout,
  isOwner,
  editing,
  onClose,
  onModuleLayoutChange,
  onRetryModule,
  cardMenu,
  onConfigureModule,
}: ProfileModulesStageProps) {
  const stageRef = useGlideHeight<HTMLDivElement>();

  return (
    <div ref={stageRef} className="relative">
      <AnimatePresence mode="popLayout" initial={false}>
        {modulesStatus && modulesStatus !== "ready" ? (
          <motion.div
            key={`status-${modulesStatus}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: EASE }}
          >
            <ProfileModulesStatus
              status={modulesStatus}
              onRetry={modulesStatus === "loading" ? undefined : onRetryProfile}
            />
          </motion.div>
        ) : modules?.length ? (
          <motion.div
            key="modules-ready"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
          >
            <LeaveProfileProvider onLeave={onClose}>
              <ProfileModules
                modules={modules}
                layout={layout}
                editable={isOwner && !editing}
                onLayoutChange={onModuleLayoutChange}
                onRetryModule={isOwner ? onRetryModule : undefined}
                cardMenu={isOwner ? cardMenu : undefined}
                onConfigure={isOwner ? onConfigureModule : undefined}
              />
            </LeaveProfileProvider>
          </motion.div>
        ) : !isOwner ? (
          <motion.div
            key="profile-private"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE }}
          >
            <PrivateProfileNotice />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function PrivateProfileNotice() {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-item px-6 py-10 text-center",
        MODULE_SURFACE,
      )}
    >
      <div className="flex size-11 items-center justify-center rounded-full bg-fill text-text-secondary">
        <LuLock size={18} />
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-title font-[600] text-text-primary">
          {t("profile.private_title")}
        </span>
        <span className="text-body text-text-tertiary">
          {t("profile.private_description")}
        </span>
      </div>
    </div>
  );
}

function ProfileHeaderSkeleton() {
  return (
    <div
      aria-hidden
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6"
    >
      <div className="flex min-w-0 items-center gap-4">
        <div className="size-[72px] shrink-0 animate-pulse rounded-item bg-fill-hover" />
        <div className="flex min-w-0 flex-col gap-2">
          <div className="h-[28px] w-[180px] max-w-full animate-pulse rounded-control bg-fill-hover" />
          <div className="h-[15px] w-[110px] animate-pulse rounded-control bg-fill" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="h-[34px] w-[96px] animate-pulse rounded-full bg-fill-hover" />
        <div className="size-[34px] animate-pulse rounded-full bg-fill" />
      </div>
    </div>
  );
}

export default function ProfileModal({
  open,
  onClose,
  profile,
  loading = false,
  isOwner,
  onSaveProfile,
  discord,
  onConnectDiscord,
  nowPlayingShared,
  onNowPlayingSharedChange,
  onRetryModule,
  cardMenu,
  onConfigureModule,
  modulesStatus,
  onRetryProfile,
  onShare,
  friends,
  friendship,
  incomingRequests,
  onOpenFriends,
  onModuleLayoutChange,
}: ProfileModalProps) {
  const editor = useProfileEditor(profile, onSaveProfile);
  const { editing } = editor;
  const shown = editor.preview;
  const identity =
    !isOwner && friendship?.status === "friends"
      ? {
          ...shown,
          badge: (
            <span className="flex items-baseline gap-2">
              {shown.badge}
              <FriendMark since={friendship.since} />
            </span>
          ),
        }
      : shown;
  const [viewportWidth, setViewportWidth] = useState(window.innerWidth);
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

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
      backdropClassName="bg-black/40 !backdrop-blur-none"
      // the dialog is only a frame here: the profile and the editor are two cards inside it
      className="!overflow-visible !rounded-none !bg-transparent p-0 !shadow-none !backdrop-blur-none !backdrop-saturate-100 transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      <div className="flex min-h-0 flex-1 items-stretch">
        <div
          className={cn(
            PROFILE_CARD_CLASS,
            // a fixed width: the frame widens around it when the editor opens, so the profile's
            // text never reflows mid-transition
            // the card only clips (rounded); the square scroller inside it does the scrolling,
            // because backdrop-blur near the edge of a rounded scroller flickers
            "@container relative flex shrink-0 flex-col overflow-hidden",
          )}
          style={{
            // the dialog leaves 16px each side and the editor takes its panel and gap; a pixel
            // width (not min()/calc) so it transitions in step with the dialog frame
            width: Math.min(
              MODAL_WIDTH,
              viewportWidth - 32 - (editing ? EDIT_PANEL_WIDTH + CARD_GAP : 0),
            ),
            transition: "width 300ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <div className="relative min-h-0 flex-1 overflow-y-auto">
            <div className="relative flex flex-col gap-5 p-5">
              <AnimatePresence mode="popLayout" initial={false}>
                {loading ? (
                  <motion.div
                    key="profile-header-loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16, ease: EASE }}
                  >
                    <ProfileHeaderSkeleton />
                  </motion.div>
                ) : (
                  <motion.div
                    key="profile-header-ready"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.24, ease: EASE }}
                    className={cn(
                      "grid grid-cols-[minmax(0,1fr)_auto] gap-x-6",
                      shown.bio?.trim() ? "items-start" : "items-center",
                    )}
                  >
                    <div className="flex min-w-0 flex-col gap-3">
                      <ProfileIdentity
                        profile={identity}
                        onPickAvatar={editing ? editor.pickAvatar : undefined}
                      />
                      <AnimatePresence initial={false}>
                        {shown.bio?.trim() ? (
                          <motion.div
                            key="profile-bio"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.22, ease: EASE }}
                          >
                            <ProfileAbout bio={shown.bio} person={identity} />
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </div>
                    <ProfileActions
                      links={shown.links}
                      friends={friends}
                      onShare={onShare}
                      friendship={isOwner ? undefined : friendship}
                      onEdit={isOwner && !editing ? editor.start : undefined}
                      incomingRequests={isOwner ? incomingRequests : undefined}
                      onOpenFriends={onOpenFriends}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              <ProfileOwnerContext.Provider value={identity}>
                <ProfileModulesStage
                  modulesStatus={loading ? "loading" : modulesStatus}
                  onRetryProfile={onRetryProfile}
                  modules={shown.modules}
                  layout={shown.moduleLayout}
                  isOwner={isOwner}
                  editing={editing}
                  onClose={onClose}
                  onModuleLayoutChange={onModuleLayoutChange}
                  onRetryModule={onRetryModule}
                  cardMenu={cardMenu}
                  onConfigureModule={onConfigureModule}
                />
              </ProfileOwnerContext.Provider>
            </div>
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
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24 }}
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
                  nowPlayingShared={nowPlayingShared}
                  onNowPlayingSharedChange={onNowPlayingSharedChange}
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

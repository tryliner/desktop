import { create } from "zustand";
import { probeConnection } from "../lib/probe";
import {
  classifyConnectionIssue,
  issueGroup,
  type ConnectionIssue,
  type IssueGroup,
} from "../lib/classify";

const ISSUE_PRIORITY: Record<IssueGroup, number> = {
  youtube: 0,
  api_degraded: 1,
  isp_blocked: 2,
  api_outage: 3,
  offline: 4,
};

export interface CheckConnectionOptions {
  includeStatus?: boolean;
  hasRecentApiFailures?: boolean;
}

export interface PresentIssueOptions {
  /** If true, opens the modal automatically (once per issue group). */
  autoOpenModal?: boolean;
}

interface ConnectionStatusState {
  activeIssue: ConnectionIssue | null;
  modalOpen: boolean;
  youtubeReachable: boolean;
  country: string | null;
  remoteMessage: Record<string, string> | null;
  /** the last published status.json verdict, a human's word needs no second look */
  remoteVerdict: string | null;
  checking: boolean;
  checkedAt: number | null;
  shownGroups: IssueGroup[];
  check: (options?: CheckConnectionOptions) => Promise<ConnectionIssue | null>;
  presentIssue: (
    issue: ConnectionIssue,
    options?: PresentIssueOptions,
  ) => boolean;
  openModal: () => void;
  closeModal: () => void;
  clearIssue: () => void;
}

let inFlight: Promise<ConnectionIssue | null> | null = null;

export const useConnectionStatusStore = create<ConnectionStatusState>(
  (set, get) => ({
    activeIssue: null,
    modalOpen: false,
    youtubeReachable: true,
    country: null,
    remoteMessage: null,
    remoteVerdict: null,
    checking: false,
    checkedAt: null,
    shownGroups: [],

    check: (options = {}) => {
      if (inFlight) return inFlight;
      set({ checking: true });
      inFlight = (async () => {
        try {
          const probe = await probeConnection({
            includeStatus: options.includeStatus,
          });
          const detected = classifyConnectionIssue(probe, {
            hasRecentApiFailures: options.hasRecentApiFailures,
          });
          set({
            youtubeReachable:
              probe.youtube !== null ? probe.youtube : get().youtubeReachable,
            country: probe.country ?? get().country,
            remoteMessage: probe.remoteStatus?.message ?? null,
            remoteVerdict: probe.remoteStatus?.status ?? null,
            checkedAt: Date.now(),
          });
          return detected;
        } finally {
          set({ checking: false });
          inFlight = null;
        }
      })();
      return inFlight;
    },

    presentIssue: (issue, options = {}) => {
      const { activeIssue, shownGroups } = get();
      const group = issueGroup(issue);

      if (
        activeIssue &&
        ISSUE_PRIORITY[issueGroup(activeIssue)] > ISSUE_PRIORITY[group]
      ) {
        return false;
      }

      const alreadyShown = shownGroups.includes(group);
      const shouldOpenModal = Boolean(options.autoOpenModal) && !alreadyShown;
      const nextShown = alreadyShown ? shownGroups : [...shownGroups, group];

      set({
        activeIssue: issue,
        modalOpen: shouldOpenModal ? true : get().modalOpen,
        shownGroups: nextShown,
      });

      return !alreadyShown;
    },

    openModal: () => {
      if (get().activeIssue) set({ modalOpen: true });
    },

    closeModal: () => set({ modalOpen: false }),

    clearIssue: () =>
      set({
        activeIssue: null,
        modalOpen: false,
        remoteMessage: null,
      }),
  }),
);

export function connectionToastsMuted(): boolean {
  return useConnectionStatusStore.getState().activeIssue !== null;
}

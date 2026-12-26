import { showToast } from "@/shared/ui/Toast";
import { createTranslatorSync, getStoredLocale } from "@/languages";
import { useConnectionStatusStore } from "../store/connectionStatusStore";
import {
  setConnectivityHooks,
  useConnectivityStore,
} from "../store/connectivityStore";
import { issueGroup, type ConnectionIssue } from "../lib/classify";
import { bestEffort } from "@/shared/lib/bestEffort";

const STARTUP_CHECK_DELAY_MS = 8_000;
const ONLINE_EVENT_SETTLE_MS = 1_500;
const YOUTUBE_RECHECK_GAP_MS = 10 * 60_000;
const ISSUE_POLL_MS = 25_000;
const STATUS_TOAST_ID = "connection-status";
// one slow or dropped probe is not an outage: ask again twice before scaring anyone
const CONFIRM_GAPS_MS = [2_500, 5_000];

let issuePollTimer: ReturnType<typeof setInterval> | null = null;
let initialized = false;

const translate = (key: string, params?: Record<string, string | number>) =>
  createTranslatorSync(getStoredLocale())(key, params);

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function needsConfirmation(issue: ConnectionIssue | null): boolean {
  return issue === "api_outage" || issue === "isp_blocked_all";
}

/** A check whose bad verdicts are asked again, the last answer wins: a probe that comes back fine ends it. */
async function checkConfirmed(
  options: Parameters<
    ReturnType<typeof useConnectionStatusStore.getState>["check"]
  >[0],
): Promise<ConnectionIssue | null> {
  const store = useConnectionStatusStore.getState();
  let detected = await store.check(options);
  for (const gap of CONFIRM_GAPS_MS) {
    if (!needsConfirmation(detected)) break;
    // an outage somebody published in status.json is not a guess, it stands as it is
    if (useConnectionStatusStore.getState().remoteVerdict === "outage") break;
    await sleep(gap);
    detected = await store.check(options);
  }
  return detected;
}

function announceBack(previous: ConnectionIssue): void {
  const youtube = issueGroup(previous) === "youtube";
  showToast(
    translate(
      youtube ? "offline.youtube_back_title" : "offline.back_online_title",
    ),
    "success",
    {
      id: STATUS_TOAST_ID,
      description: translate(
        youtube ? "offline.youtube_back_desc" : "offline.back_online_desc",
      ),
    },
  );
}

function announceDegraded(): void {
  showToast(translate("connectivity.degraded_toast_title"), "info", {
    id: STATUS_TOAST_ID,
    description: translate("connectivity.degraded_toast_desc"),
    action: {
      label: translate("connectivity.degraded_toast_action"),
      onClick: () => useConnectionStatusStore.getState().openModal(),
    },
  });
}

function applyDetectedIssue(issue: ConnectionIssue): void {
  const store = useConnectionStatusStore.getState();
  if (issue === "api_degraded") {
    const firstTime = store.presentIssue(issue, { autoOpenModal: false });
    if (firstTime) announceDegraded();
    return;
  }
  store.presentIssue(issue, { autoOpenModal: true });
}

export function noteYoutubeTrouble(
  kind: "failed" | "refused" = "failed",
): void {
  const { checkedAt, checking, activeIssue } =
    useConnectionStatusStore.getState();
  if (kind === "refused") {
    applyDetectedIssue("youtube_refused");
    return;
  }
  if (checking) return;
  if (activeIssue === "isp_blocked_all" || activeIssue === "youtube_blocked") {
    return;
  }
  if (checkedAt !== null && Date.now() - checkedAt < YOUTUBE_RECHECK_GAP_MS) {
    return;
  }
  void useConnectionStatusStore
    .getState()
    .check({ includeStatus: false })
    .then((detected) => {
      if (detected === "youtube_blocked" || detected === "isp_blocked_all") {
        applyDetectedIssue(detected);
      }
    });
}

export async function retryConnection(): Promise<boolean> {
  const store = useConnectionStatusStore.getState();
  const previous = store.activeIssue;
  if (!previous) return true;
  if (previous === "youtube_refused") {
    store.clearIssue();
    return true;
  }
  const detected = await store.check({ includeStatus: true });
  const latest = useConnectionStatusStore.getState();
  if (detected === null) {
    latest.clearIssue();
    useConnectivityStore.getState().reset();
    announceBack(previous);
    return true;
  }
  if (detected !== previous) {
    applyDetectedIssue(detected);
  }
  return false;
}

function stopIssuePoll(): void {
  if (issuePollTimer) clearInterval(issuePollTimer);
  issuePollTimer = null;
}

function syncIssuePoll(): void {
  const { activeIssue } = useConnectionStatusStore.getState();
  if (!activeIssue || activeIssue === "youtube_refused") {
    stopIssuePoll();
    return;
  }
  if (issuePollTimer) return;
  issuePollTimer = setInterval(() => {
    if (useConnectionStatusStore.getState().checking) return;
    void retryConnection().then((resolved) => {
      if (resolved) stopIssuePoll();
    });
  }, ISSUE_POLL_MS);
}

export function initConnectivity(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  bestEffort(() => localStorage.removeItem("liner_offline_mode"));

  useConnectionStatusStore.subscribe((state, previous) => {
    if (state.activeIssue !== previous.activeIssue) syncIssuePoll();
  });

  setConnectivityHooks({
    suppress: () => useConnectionStatusStore.getState().activeIssue !== null,
    onTrip: async () => {
      const detected = await checkConfirmed({
        includeStatus: true,
        hasRecentApiFailures: true,
      });
      if (detected) {
        applyDetectedIssue(detected);
      }
      return "handled";
    },
  });

  window.addEventListener("offline", () => {
    applyDetectedIssue("offline");
  });

  window.addEventListener("online", () => {
    const { activeIssue } = useConnectionStatusStore.getState();
    if (activeIssue === "offline") {
      setTimeout(() => void retryConnection(), ONLINE_EVENT_SETTLE_MS);
    }
  });

  if (!navigator.onLine) {
    applyDetectedIssue("offline");
    return;
  }

  setTimeout(() => {
    void checkConfirmed({ includeStatus: true }).then((detected) => {
      if (detected) applyDetectedIssue(detected);
    });
  }, STARTUP_CHECK_DELAY_MS);
}

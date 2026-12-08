export {
  useConnectivityStore,
  recordConnectivityFailure,
} from "./store/connectivityStore";
export type { FailureEntry } from "./store/connectivityStore";
export { default as ConnectionIssueModal } from "./ui/ConnectionIssueModal";
export { default as SidebarStatusBadge } from "./ui/SidebarStatusBadge";
export {
  useConnectionStatusStore,
  connectionToastsMuted,
} from "./store/connectionStatusStore";
export {
  initConnectivity,
  noteYoutubeTrouble,
  retryConnection,
} from "./engine/connectionController";
export type { ConnectionIssue, IssueGroup } from "./lib/classify";

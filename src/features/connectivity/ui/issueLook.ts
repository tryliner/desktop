import {
  ForbidCircleLine,
  ServerLine,
  WifiOffLine,
  YoutubeLine,
} from "@mingcute/react";
import type { ConnectionIssue } from "@/shared/connectivity/lib/classify";

export type IssueTone = "neutral" | "warning" | "danger";

/** one icon and tone per issue, for the sidebar badge */
export function issueLook(issue: ConnectionIssue): {
  Icon: typeof ServerLine;
  tone: IssueTone;
} {
  switch (issue) {
    case "offline":
      return { Icon: WifiOffLine, tone: "neutral" };
    case "isp_blocked_all":
      return { Icon: ForbidCircleLine, tone: "danger" };
    case "youtube_blocked":
    case "youtube_refused":
      return { Icon: YoutubeLine, tone: "danger" };
    case "api_degraded":
      return { Icon: ServerLine, tone: "warning" };
    case "api_outage":
      return { Icon: ServerLine, tone: "danger" };
  }
}

/** the badge's status dot */
export const TONE_DOT: Record<IssueTone, string> = {
  neutral: "bg-text-tertiary",
  warning: "bg-amber-500 dark:bg-amber-400",
  danger: "bg-red-500 dark:bg-red-400",
};

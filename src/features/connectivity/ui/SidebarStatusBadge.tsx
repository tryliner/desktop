import { useTranslation } from "@/languages";
import { Tooltip } from "@/shared/ui";
import { cn } from "@/shared/lib";
import { useConnectionStatusStore } from "@/shared/connectivity/store/connectionStatusStore";
import type { ConnectionIssue } from "@/shared/connectivity/lib/classify";
import { issueLook, TONE_DOT } from "./issueLook";

function tooltipKeyFor(issue: ConnectionIssue): string {
  switch (issue) {
    case "api_degraded":
      return "connectivity.badge_degraded";
    case "api_outage":
      return "connectivity.badge_outage";
    case "isp_blocked_all":
      return "connectivity.badge_isp_blocked";
    case "youtube_blocked":
    case "youtube_refused":
      return "connectivity.badge_youtube_blocked";
    case "offline":
      return "connectivity.badge_offline";
  }
}

export default function SidebarStatusBadge() {
  const { t } = useTranslation();
  const activeIssue = useConnectionStatusStore((state) => state.activeIssue);
  const openModal = useConnectionStatusStore((state) => state.openModal);

  const visible = activeIssue !== null;
  const look = activeIssue ? issueLook(activeIssue) : null;

  return (
    <div
      className={cn(
        "flex items-center justify-center overflow-hidden transition-[opacity,transform,max-height,margin] duration-250 ease-out",
        visible
          ? "max-h-[38px] opacity-100 scale-100 mb-[6px]"
          : "max-h-0 opacity-0 scale-90 mb-0 pointer-events-none",
      )}
      aria-hidden={!visible}
    >
      {look ? (
        <Tooltip
          content={t(tooltipKeyFor(activeIssue!))}
          side="right"
          sideOffset={12}
        >
          {/* the sidebar's own button look (SidebarSettingsButton), the issue's icon with a
              status dot in its tone instead of a loud warning sign */}
          <button
            type="button"
            onClick={openModal}
            aria-label={t(tooltipKeyFor(activeIssue!))}
            className="group relative inline-flex h-[36px] w-[44px] cursor-pointer items-center justify-center rounded-[9px] border-0 bg-transparent p-0 transition-[background-color,transform] duration-150 hover:bg-fill-hover active:scale-[0.96]"
          >
            <look.Icon
              size={22}
              className="text-text-primary opacity-65 transition-opacity duration-150 ease-out group-hover:opacity-95"
            />
            <span
              aria-hidden
              className={cn(
                "absolute right-[10px] top-[6px] h-[8px] w-[8px] rounded-full ring-2 ring-bg-canvas",
                TONE_DOT[look.tone],
              )}
            />
          </button>
        </Tooltip>
      ) : null}
    </div>
  );
}

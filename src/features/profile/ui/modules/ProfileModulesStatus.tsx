import { Refresh2Line, ServerLine, UnlinkLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import type { ProfileLoadStatus } from "../../api/useMyProfile";

interface ProfileModulesStatusProps {
  status: Exclude<ProfileLoadStatus, "ready">;
  onRetry?: () => void;
}

/**
 * What stands in for the module grid while it cannot show: a skeleton of two columns while it
 * loads, or a card that says why it is not there (this server has no profiles yet, or loading
 * failed, with a retry).
 */
export function ProfileModulesStatus({
  status,
  onRetry,
}: ProfileModulesStatusProps) {
  const { t } = useTranslation();

  if (status === "loading") {
    return (
      <div aria-busy className="grid grid-cols-2 items-start gap-3">
        {[
          [112, 168],
          [148, 120],
        ].map((heights, column) => (
          <div key={column} className="flex flex-col gap-3">
            {heights.map((height, index) => (
              <div
                key={index}
                className="animate-pulse rounded-item bg-fill-subtle"
                style={{
                  height,
                  animationDelay: `${(column + index) * 120}ms`,
                }}
              />
            ))}
          </div>
        ))}
      </div>
    );
  }

  const unavailable = status === "unavailable";
  return (
    <div className="flex items-center gap-3 rounded-item bg-fill-subtle p-4">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-item bg-fill-hover text-text-secondary">
        {unavailable ? <ServerLine size={22} /> : <UnlinkLine size={22} />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
        <span className="text-label font-[600] text-text-primary">
          {unavailable
            ? t("profile.status.unavailable")
            : t("profile.status.failed")}
        </span>
        <span className="text-caption text-text-tertiary">
          {unavailable
            ? t("profile.status.unavailable_hint")
            : t("profile.status.failed_hint")}
        </span>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-control border-0 bg-fill-hover px-3 text-body font-[500] text-text-secondary transition-colors duration-150 hover:bg-fill-strong hover:text-text-primary active:scale-[0.97]"
        >
          <Refresh2Line size={14} />
          {t("profile.retry")}
        </button>
      ) : null}
    </div>
  );
}

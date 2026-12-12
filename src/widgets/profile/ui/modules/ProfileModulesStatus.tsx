import { Refresh2Line, ServerLine, UnlinkLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ProfileLoadStatus } from "../../api/useMyProfile";
import { MODULE_SURFACE } from "./ModuleCard";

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
        {/* Left column: tracks list + albums grid skeleton */}
        <div className="flex flex-col gap-3">
          <div
            className={cn(
              "flex flex-col gap-3 rounded-item p-3",
              MODULE_SURFACE,
            )}
          >
            <div className="h-[18px] w-[112px] animate-pulse rounded-full bg-fill-hover" />
            <div className="flex flex-col gap-2">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="flex items-center gap-2.5 animate-pulse"
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  <div className="size-8 shrink-0 rounded-control bg-fill-hover" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <div
                      className="h-[11px] rounded-full bg-fill-hover"
                      style={{ width: `${72 - i * 11}%` }}
                    />
                    <div
                      className="h-[9px] rounded-full bg-fill"
                      style={{ width: `${48 - i * 6}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            className={cn(
              "flex flex-col gap-3 rounded-item p-3",
              MODULE_SURFACE,
            )}
          >
            <div className="h-[18px] w-[124px] animate-pulse rounded-full bg-fill-hover" />
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="aspect-square w-full animate-pulse rounded-control bg-fill-hover"
                  style={{ animationDelay: `${i * 70}ms` }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Right column: artists chips + playlists tiles skeleton */}
        <div className="flex flex-col gap-3">
          <div
            className={cn(
              "flex flex-col gap-3 rounded-item p-3",
              MODULE_SURFACE,
            )}
          >
            <div className="h-[18px] w-[104px] animate-pulse rounded-full bg-fill-hover" />
            <div className="flex flex-wrap gap-1.5">
              {[96, 118, 84, 108].map((w, i) => (
                <div
                  key={i}
                  className="h-[36px] animate-pulse rounded-control bg-fill-hover"
                  style={{ width: w, animationDelay: `${i * 80}ms` }}
                />
              ))}
            </div>
          </div>

          <div
            className={cn(
              "grid grid-cols-2 gap-3 rounded-item p-2",
              MODULE_SURFACE,
            )}
          >
            {[0, 1].map((i) => (
              <div
                key={i}
                className="aspect-square w-full animate-pulse rounded-control bg-fill-hover"
                style={{ animationDelay: `${(i + 1) * 90}ms` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const unavailable = status === "unavailable";
  return (
    <div
      className={cn("flex items-center gap-3 rounded-item p-4", MODULE_SURFACE)}
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-control bg-fill-hover text-text-secondary">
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

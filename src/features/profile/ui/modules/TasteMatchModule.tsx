import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { ModuleCard } from "./ModuleCard";
import { SliceShiftGlow } from "./SliceShiftGlow";

interface TasteMatchModuleProps {
  percent: number;
  sharedArtists: string[];
  avatarUrls: string[];
}

function MatchedAvatars({ urls }: { urls: string[] }) {
  return (
    <div className="flex shrink-0 self-end">
      {urls.slice(0, 2).map((url, index) => (
        <img
          key={url}
          src={url}
          alt=""
          draggable={false}
          className={cn(
            "size-18 rounded-full object-cover select-none",
            index === 0 ? "relative z-10" : "-ml-6",
          )}
        />
      ))}
    </div>
  );
}

export function TasteMatchModule({
  percent,
  sharedArtists,
  avatarUrls,
}: TasteMatchModuleProps) {
  const { t } = useTranslation();
  const [first, second] = avatarUrls;

  return (
    <ModuleCard
      title={t("profile.taste_match")}
      glow={
        <>
          {second ? (
            <SliceShiftGlow
              src={second}
              className="top-[20%] left-[29%] h-[86%] w-[71%] opacity-30 blur-2xl"
            />
          ) : null}
          {first ? (
            <SliceShiftGlow
              src={first}
              className="-top-[4%] left-0 h-[54%] w-full opacity-50 blur-[2px] [mask-composite:intersect] [mask-image:linear-gradient(to_bottom,#000_45%,transparent),linear-gradient(to_right,transparent_15%,#000_65%)]"
            />
          ) : null}
        </>
      }
    >
      <div className="flex min-w-0 items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="text-[72px] leading-none font-[900] tracking-[-0.04em] text-text-primary/90 tabular-nums">
            {percent}%
          </span>
          {sharedArtists.length ? (
            <span className="line-clamp-2 max-w-48 text-label font-[500] text-text-secondary">
              {t("profile.taste_shared", { artists: sharedArtists.join(", ") })}
            </span>
          ) : null}
        </div>
        <MatchedAvatars urls={avatarUrls} />
      </div>
    </ModuleCard>
  );
}

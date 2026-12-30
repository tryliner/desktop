import { memo } from "react";
import ScrollableRow from "@/shared/ui/ScrollableRow";
import { useTranslation } from "@/languages";
import type { DailyMix } from "../hooks/useDailyMixes";
import DailyMixCard from "./DailyMixCard";

export interface DailyMixesSectionProps {
  mixes: DailyMix[];
  headingMarginTop?: string;
  accentCoverUrl?: string;
  lead?: React.ReactNode;
}

// the brand pistachio, its deep shade on the light theme
const BRAND_ACCENT = "var(--accent-brand-text)";

const headingStyle: React.CSSProperties = {
  fontFamily: "var(--font-roboto-flex), sans-serif",
  fontWeight: 515,
  fontVariationSettings:
    "'wght' 515, 'GRAD' 55, 'XOPQ' 100, 'wdth' 134, 'opsz' 144",
};

const accentWordStyle: React.CSSProperties = {
  fontVariationSettings:
    "'wght' 580, 'GRAD' 65, 'XOPQ' 100, 'wdth' 134, 'opsz' 144",
};

function DailyMixesSection({
  mixes,
  headingMarginTop = "mt-[22px]",
  lead,
}: DailyMixesSectionProps) {
  const { t } = useTranslation();

  if (mixes.length === 0) return null;

  const fullTitle = t("home.dailyMixes") || "Your Mixes";
  const spaceIdx = fullTitle.indexOf(" ");
  const leadWord = spaceIdx > 0 ? fullTitle.slice(0, spaceIdx) : fullTitle;
  const accentWord = spaceIdx > 0 ? fullTitle.slice(spaceIdx + 1) : "";

  return (
    <div className="flex flex-col pt-[22px]">
      <div
        className={`${headingMarginTop} px-[24px] flex items-center justify-between`}
      >
        <h2
          className="font-roboto-flex-heading text-text-primary text-[34px] m-0 leading-none tracking-tight"
          style={headingStyle}
        >
          <span>{leadWord}</span>
          {accentWord ? (
            <>
              {" "}
              <span style={{ ...accentWordStyle, color: BRAND_ACCENT }}>
                {accentWord}
              </span>
            </>
          ) : null}
        </h2>
      </div>

      <ScrollableRow className="flex gap-[28px] px-[24px] mt-[22px] overflow-x-auto pb-[2px]">
        {lead}
        {mixes.map((mix, index) => (
          <DailyMixCard
            key={`daily-mix-${mix.id}-${index}`}
            mix={mix}
            index={index}
          />
        ))}
      </ScrollableRow>
    </div>
  );
}

export default memo(DailyMixesSection);

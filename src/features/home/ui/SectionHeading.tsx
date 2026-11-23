import type { CSSProperties, ReactNode } from "react";

export interface SectionHeadingProps {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  marginTop?: string;
}

// the brand pistachio, its deep shade on the light theme
const BRAND_ACCENT = "var(--accent-brand-text)";

const headingStyle: CSSProperties = {
  fontFamily: "var(--font-roboto-flex), sans-serif",
  fontWeight: 515,
  fontVariationSettings:
    "'wght' 515, 'GRAD' 55, 'XOPQ' 100, 'wdth' 134, 'opsz' 144",
};

const accentWordStyle: CSSProperties = {
  fontVariationSettings:
    "'wght' 580, 'GRAD' 65, 'XOPQ' 100, 'wdth' 134, 'opsz' 144",
};

export function SectionHeading({
  title,
  subtitle,
  badge,
  marginTop = "mt-[22px]",
}: SectionHeadingProps) {
  const spaceIdx = title.indexOf(" ");
  const leadWord = spaceIdx > 0 ? title.slice(0, spaceIdx) : title;
  const accentWord = spaceIdx > 0 ? title.slice(spaceIdx + 1) : "";

  return (
    <div className={`${marginTop} px-[24px] flex items-center justify-between`}>
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center gap-2.5">
          <h2
            className="font-roboto-flex-heading text-text-primary text-[30px] m-0 leading-none tracking-tight"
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
          {badge}
        </div>
        {subtitle && (
          <p className="text-body text-text-tertiary m-0 mt-0.5 font-normal">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

export default SectionHeading;

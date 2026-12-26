import { memo } from "react";
import { useTranslation } from "@/languages";
import { useYoutubeHomeFeed } from "../hooks/useYoutubeHomeFeed";
import PopularTracksSection from "./PopularTracksSection";

export interface YoutubeHomeFeedSectionProps {
  sessionKey: string;
  headingMarginTop?: string;
}

function YoutubeHomeFeedSection({
  sessionKey,
  headingMarginTop = "mt-[22px]",
}: YoutubeHomeFeedSectionProps) {
  const { t } = useTranslation();
  const { items } = useYoutubeHomeFeed(sessionKey);

  if (items.length === 0) return null;

  return (
    <PopularTracksSection
      title={t("home.fromYourYoutube")}
      items={items}
      headingMarginTop={headingMarginTop}
    />
  );
}

export default memo(YoutubeHomeFeedSection);

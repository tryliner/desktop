import { motion } from "framer-motion";
import {
  GridFill,
  Music2Fill,
  User2Fill,
  Group2Fill,
  AlbumFill,
  PlaylistFill,
} from "@mingcute/react";
import { useTranslation } from "@/languages";
import { SEARCH_FILTER_KEYS, type SearchFilterKey } from "./useGlobalSearch";

interface SearchFilterTabsProps {
  activeFilter: SearchFilterKey;
  onSelect: (key: SearchFilterKey) => void;
}

export function SearchFilterTabs({
  activeFilter,
  onSelect,
}: SearchFilterTabsProps) {
  const { t } = useTranslation();
  const filterLabels: Record<SearchFilterKey, string> = {
    all: t("common.all"),
    tracks: t("common.songs"),
    artists: t("common.artists"),
    albums: t("common.albums"),
    playlists: t("common.playlists"),
    users: t("common.users"),
  };

  return (
    <div className="flex gap-[6px] px-[14px] pt-[12px] pb-[6px] shrink-0 overflow-x-auto">
      {SEARCH_FILTER_KEYS.map((key) => {
        const label = filterLabels[key];
        const isActive = activeFilter === key;
        let Icon = GridFill;
        if (key === "tracks") Icon = Music2Fill;
        else if (key === "artists") Icon = User2Fill;
        else if (key === "albums") Icon = AlbumFill;
        else if (key === "playlists") Icon = PlaylistFill;
        else if (key === "users") Icon = Group2Fill;

        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelect(key)}
            className={`
                                relative flex items-center gap-[7px] px-[13px] py-[7px] rounded-item text-[13.5px] font-normal transition-colors border-none bg-transparent cursor-pointer select-none shrink-0
                                ${
                                  isActive
                                    ? "text-text-primary font-medium"
                                    : "text-text-secondary hover:text-text-primary hover:bg-border-alpha-14"
                                }
                              `}
            style={{
              lineHeight: "1.2",
            }}
          >
            {isActive && (
              <motion.div
                layoutId="activeFilterPill"
                className="absolute inset-0 rounded-item bg-border-alpha-14 pointer-events-none z-0"
                transition={{
                  type: "spring",
                  stiffness: 450,
                  damping: 35,
                }}
              />
            )}
            <span className="relative z-[1] flex items-center gap-[7px]">
              <Icon size={15} />
              <span>{label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

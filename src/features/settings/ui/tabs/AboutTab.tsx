import { useMemo } from "react";
import { useTranslation, getTranslationsForAllLocales } from "@/languages";
import logo from "@/assets/logo.svg";
import { AboutTabLinks } from "./AboutTabLinks";
import { AboutBackdrop } from "./AboutBackdrop";
import { APP_VERSION } from "@/shared/config/version";

export function AboutTab({ searchQuery }: { searchQuery?: string }) {
  const { t } = useTranslation();

  const isMatch = useMemo(() => {
    if (!searchQuery?.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const searchableKeys = [
      "settings.about.liner",
      "settings.about.tagline",
      "settings.about.updates_title",
      "settings.about.build_info",
    ];
    return searchableKeys.some((k) =>
      getTranslationsForAllLocales(k).some((txt) =>
        txt.toLowerCase().includes(q),
      ),
    );
  }, [searchQuery]);

  if (!isMatch) return null;

  return (
    <div className="relative flex min-h-[340px] w-full flex-col overflow-hidden rounded-panel bg-fill-subtle p-[28px]">
      <AboutBackdrop />
      <div className="relative flex items-start justify-between">
        <div className="flex flex-col items-start gap-[8px]">
          <img
            src={logo}
            alt=""
            width={45}
            height={35}
            className="theme-logo h-[34px] w-auto"
            draggable={false}
          />
          <span className="font-montserrat text-[22px] font-[700] leading-none text-text-primary">
            {t("settings.about.liner")}
          </span>
        </div>
        <span className="inline-flex h-[34px] items-center gap-[8px] rounded-full bg-fill-hover px-[14px] text-label font-[600] text-text-primary select-none">
          <span className="size-[8px] rounded-full bg-emerald-400" />v
          {APP_VERSION}
        </span>
      </div>

      <div className="relative mt-auto flex flex-col items-start gap-[10px] pt-[40px]">
        <span className="text-body text-text-secondary select-none">
          {`Client ${APP_VERSION}`}
        </span>
        <div className="mt-[18px]">
          <AboutTabLinks />
        </div>
      </div>
    </div>
  );
}

import { sidebarNavItems } from "@/features/navigation/data/navigation";
import { useTranslation } from "@/languages";
import { useModalStore } from "@/features/library";
import { Tooltip } from "@/shared/ui";
import { cn } from "@/shared/lib";

export function SidebarSettingsButton() {
  const { t } = useTranslation();
  const settingsOpen = useModalStore((state) => state.settingsOpen);
  const toggleSettings = useModalStore((state) => state.toggleSettings);

  const settingsItem = sidebarNavItems.find((item) => item.id === "settings");
  if (!settingsItem) return null;

  const Icon = settingsItem.Icon;
  const tooltipLabel = t("common.sidebar.settings") || settingsItem.label;

  return (
    <Tooltip content={tooltipLabel} side="right" sideOffset={12}>
      <button
        type="button"
        aria-pressed={settingsOpen}
        onClick={toggleSettings}
        className={cn(
          "group relative inline-flex h-[36px] w-[44px] items-center justify-center rounded-[9px] border-0 p-0 cursor-pointer active:scale-[0.96] transition-[background-color,transform] duration-150",
          settingsOpen
            ? "bg-white/[0.10]"
            : "bg-transparent hover:bg-white/[0.06]",
        )}
      >
        <Icon
          size={26}
          className={cn(
            "relative z-10 text-text-primary transition-opacity duration-150 ease-out",
            settingsOpen
              ? "opacity-100"
              : "opacity-65 group-hover:opacity-95",
          )}
        />
      </button>
    </Tooltip>
  );
}

import {
  DownLine,
  EyeCloseLine,
  EyeLine,
  PinLine,
  UpLine,
} from "@mingcute/react";
import { useTranslation } from "@/languages";
import { useHomeFeedPreferences } from "@/features/home/store/homeFeedPreferences";
import { SettingBlock, SettingSection } from "../controls";

const buttonClass =
  "inline-flex size-8 items-center justify-center rounded-control text-text-secondary hover:bg-fill-hover aria-pressed:bg-fill aria-pressed:text-text-primary disabled:opacity-25";

export function HomeFeedSection({ searchQuery }: { searchQuery?: string }) {
  const { t } = useTranslation();
  const { sections, move, togglePinned, toggleVisible, reset } =
    useHomeFeedPreferences();
  return (
    <SettingSection>
      <SettingBlock
        title={t("home_feed.title")}
        description={t("home_feed.description")}
        titleKey="home_feed.title"
        descKey="home_feed.description"
        searchQuery={searchQuery}
      >
        <ul className="m-0 list-none p-0">
          {sections.map(({ id, visible, pinned }, index) => {
            const section = t("home." + id);
            const controls = [
              {
                id: "visible",
                label: t(visible ? "home_feed.hide" : "home_feed.show", {
                  section,
                }),
                icon: visible ? EyeLine : EyeCloseLine,
                action: () => toggleVisible(id),
                pressed: visible,
              },
              {
                id: "pinned",
                label: t(pinned ? "home_feed.unpin" : "home_feed.pin", {
                  section,
                }),
                icon: PinLine,
                action: () => togglePinned(id),
                pressed: pinned,
              },
              {
                id: "up",
                label: t("home_feed.up", { section }),
                icon: UpLine,
                action: () => move(id, -1),
                disabled: sections[index - 1]?.pinned !== pinned,
              },
              {
                id: "down",
                label: t("home_feed.down", { section }),
                icon: DownLine,
                action: () => move(id, 1),
                disabled: sections[index + 1]?.pinned !== pinned,
              },
            ];
            return (
              <li key={id} className="flex items-center gap-1 py-1">
                <span
                  className={
                    "min-w-0 flex-1 truncate text-body " +
                    (visible ? "text-text-primary" : "text-text-tertiary")
                  }
                >
                  {section}
                </span>
                {controls.map(
                  ({ id, label, icon: Icon, action, pressed, disabled }) => (
                    <button
                      type="button"
                      key={id}
                      aria-label={label}
                      title={label}
                      aria-pressed={pressed}
                      disabled={disabled}
                      onClick={action}
                      className={buttonClass}
                    >
                      <Icon size={16} />
                    </button>
                  ),
                )}
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={reset}
          className="self-end rounded-control bg-fill px-3 py-1 text-body hover:bg-fill-hover"
        >
          {t("home_feed.reset")}
        </button>
      </SettingBlock>
    </SettingSection>
  );
}

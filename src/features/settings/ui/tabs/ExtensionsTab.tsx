import catalog from "@/shared/extensions/catalog.json";
import { useExtensions } from "@/shared/extensions/store";
import { useNavigate } from "react-router-dom";
import { useModalStore } from "@/features/library";
import { useState } from "react";
import { useTranslation } from "@/languages";
import Button from "@/shared/ui/Button";
import TextInput from "@/shared/ui/TextInput";
import { SettingSection } from "../controls";

type Destination = "Overlay" | "Appearance" | "Playback";

export function ExtensionsTab({
  onConfigure,
}: {
  onConfigure: (tab: Destination) => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const enabled = useExtensions((state) => state.enabled);
  const [selected, setSelected] = useState(enabled);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const openInstaller = async () => {
    setBusy(true);
    setMessage("");
    try {
      if (!window.linerElectron?.openExtensionInstaller)
        throw new Error(t("extensions.desktop_required"));
      await window.linerElectron.openExtensionInstaller(link.trim());
      setMessage(t("extensions.terminal_open"));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <SettingSection>
      <div className="flex flex-col gap-4 rounded-item bg-fill p-4">
        <h3 className="m-0 text-title font-semibold">{t("extensions.pack")}</h3>
        <p className="m-0 text-body text-text-secondary">
          {t("extensions.includes")}
        </p>
        <div className="flex flex-col gap-2">
          {catalog.map((feature) => (
            <div
              key={feature.id}
              className="flex items-center gap-3 rounded-control bg-fill p-3"
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={selected.includes(feature.id)}
                  onChange={(event) =>
                    setSelected((current) =>
                      event.target.checked
                        ? [...current, feature.id]
                        : current.filter((id) => id !== feature.id),
                    )
                  }
                />
                <span>
                  <span className="block text-body font-semibold">
                    {t("extensions.features." + feature.id + ".title")}
                  </span>
                  <span className="block text-caption text-text-secondary">
                    {t("extensions.features." + feature.id + ".description")}
                  </span>
                </span>
              </label>
              {enabled.includes(feature.id) && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (
                      feature.target === "Appearance" ||
                      feature.target === "Playback"
                    ) {
                      onConfigure(feature.target);
                    } else if (feature.target === "LyricsPopup") {
                      onConfigure("Overlay");
                    } else {
                      useModalStore.getState().closeSettings();
                      navigate(
                        feature.target === "Local"
                          ? "/library/local"
                          : feature.target === "Library"
                            ? "/library"
                            : "/",
                      );
                    }
                  }}
                >
                  {t("extensions.open_feature")}
                </Button>
              )}
            </div>
          ))}
          <Button
            disabled={
              busy ||
              (selected.length === enabled.length &&
                selected.every((id) => enabled.includes(id)))
            }
            onClick={async () => {
              setBusy(true);
              try {
                if (!window.linerElectron?.applyExtensionSelection)
                  throw new Error(t("extensions.desktop_required"));
                await window.linerElectron.applyExtensionSelection(selected);
              } catch (error) {
                setMessage(
                  error instanceof Error ? error.message : String(error),
                );
                setBusy(false);
              }
            }}
          >
            {t("extensions.apply_restart")}
          </Button>
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-3">
        <label htmlFor="extension-link" className="text-body font-semibold">
          {t("extensions.link")}
        </label>
        <TextInput
          id="extension-link"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://example.com/liner-pack.json"
        />
        <p className="m-0 text-caption text-text-secondary">
          {t("extensions.install_description")}
        </p>
        <Button disabled={busy} onClick={() => void openInstaller()}>
          {t("extensions.open_terminal")}
        </Button>
        <p role="status" className="m-0 text-body text-text-secondary">
          {message}
        </p>
      </div>
    </SettingSection>
  );
}

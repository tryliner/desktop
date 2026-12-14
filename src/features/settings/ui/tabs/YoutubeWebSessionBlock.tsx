import { useState } from "react";
import { useTranslation } from "@/languages";
import { Button } from "@/shared/ui";
import {
  connectYoutubeWebSession,
  disconnectYoutubeWebSession,
  useYoutubeWebConnected,
} from "@/shared/youtube";
import { SettingBlock } from "../controls";

export function YoutubeWebSessionBlock({
  searchQuery,
}: {
  searchQuery?: string;
}) {
  const { t } = useTranslation();
  const connected = useYoutubeWebConnected();
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      await connectYoutubeWebSession(pasted);
      setPasted("");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message.replace(/^.*?Error: /, ""));
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setBusy(true);
    try {
      await disconnectYoutubeWebSession();
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingBlock
      title={t("settings.youtube.web_session.title")}
      description={
        connected
          ? t("settings.youtube.web_session.connected")
          : t("settings.youtube.web_session.description")
      }
      titleKey="settings.youtube.web_session.title"
      descKey="settings.youtube.web_session.description"
      searchQuery={searchQuery}
    >
      {connected ? (
        <Button
          variant="secondary"
          size="sm"
          type="button"
          disabled={busy}
          onClick={() => void disconnect()}
          className="self-start"
        >
          {t("settings.youtube.web_session.remove")}
        </Button>
      ) : (
        <div className="flex flex-col gap-[8px]">
          <textarea
            value={pasted}
            rows={4}
            spellCheck={false}
            disabled={busy}
            placeholder={t("settings.youtube.web_session.placeholder")}
            onChange={(e) => setPasted(e.target.value)}
            className="w-full resize-none rounded-[12px] border-0 bg-black/[0.05] dark:bg-white/[0.07] px-[14px] py-[12px] font-mono text-[12px] text-text-primary placeholder:text-text-tertiary outline-none transition-colors duration-150 focus:bg-black/[0.07] dark:focus:bg-white/[0.1] disabled:opacity-50"
          />
          {error ? (
            <p className="m-0 text-[12px] text-red-400">{error}</p>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            type="button"
            disabled={busy || !pasted.trim()}
            onClick={() => void connect()}
            className="self-start"
          >
            {t("settings.youtube.web_session.connect")}
          </Button>
        </div>
      )}
    </SettingBlock>
  );
}

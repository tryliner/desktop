import { useEffect, useRef, useState } from "react";
import { CheckLine, LinkLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { DialogButton, MorphLabel, showToast } from "@/shared/ui";

const COPIED_MS = 1600;

export function CopyLinkButton({
  onCopy,
  iconSize = 15,
  className,
}: {
  onCopy: () => Promise<void>;
  iconSize?: number;
  className?: string;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = () =>
    onCopy().then(
      () => {
        setCopied(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
      },
      () => showToast(t("friends.action_failed"), "error"),
    );

  const idle = (
    <>
      <LinkLine size={iconSize} className="shrink-0" />
      {t("player.room.copy_link")}
    </>
  );

  return (
    <DialogButton className={className} onClick={copy}>
      {/* the idle label always holds the width, so the row never reflows */}
      <span className="relative inline-flex">
        <span
          aria-hidden
          className="invisible inline-flex items-center gap-[6px]"
        >
          {idle}
        </span>
        <MorphLabel id={copied ? "copied" : "idle"} className="gap-[6px]">
          {copied ? (
            <>
              <CheckLine
                size={iconSize}
                className="shrink-0 text-accent-brand-text"
              />
              {t("player.room.link_copied")}
            </>
          ) : (
            idle
          )}
        </MorphLabel>
      </span>
    </DialogButton>
  );
}

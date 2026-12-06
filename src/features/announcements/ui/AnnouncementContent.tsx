import { CloseLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { DialogActions, DialogButton } from "@/shared/ui/DialogActions";
import { cn } from "@/shared/lib";
import { renderMarkdown, type LinkHandler } from "../lib/markdown";
import type { Announcement, AnnouncementButton } from "../types";

interface Props {
  announcement: Announcement;
  compact: boolean;
  onClose: () => void;
  onLink: LinkHandler;
  onButton: (button: AnnouncementButton) => void;
}

function Media({ announcement }: { announcement: Announcement }) {
  const media = announcement.media;
  if (!media) return null;
  const className = "block h-full w-full object-cover";
  return (
    <div
      className="relative w-full overflow-hidden bg-fill"
      style={{ aspectRatio: media.ratio }}
    >
      {media.type === "video" ? (
        <video
          key={media.url}
          src={media.url}
          className={className}
          autoPlay
          loop
          muted
          playsInline
        />
      ) : (
        <img src={media.url} alt="" className={className} draggable={false} />
      )}
    </div>
  );
}

export default function AnnouncementContent({
  announcement,
  compact,
  onClose,
  onLink,
  onButton,
}: Props) {
  const { t } = useTranslation();
  const { align, body, buttons, layout, media, title } = announcement;
  const overlay = layout === "overlay" && media !== null;
  const centered = align === "center";
  const padding = compact ? "px-[14px]" : "px-[20px]";

  const heading = title && (
    <h2
      className={cn(
        "m-0 font-[650] leading-[1.2] tracking-[-0.01em]",
        compact ? "text-title" : "text-[20px]",
        overlay ? "text-white" : "text-text-primary",
        centered && "text-center",
        !media && (centered ? "px-[30px]" : "pr-[30px]"),
      )}
    >
      {title}
    </h2>
  );

  return (
    <div className="relative flex min-h-0 flex-col">
      <button
        type="button"
        aria-label={t("common.close") || "Close"}
        data-no-window-drag
        onClick={onClose}
        className={cn(
          "absolute right-[10px] top-[10px] z-10 inline-flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-full border-0 transition-colors",
          media
            ? "bg-black/45 text-white backdrop-blur-md hover:bg-black/65"
            : "bg-fill text-text-secondary hover:bg-fill-hover hover:text-text-primary",
        )}
      >
        <CloseLine size={15} />
      </button>

      <div className="relative min-h-0 shrink overflow-hidden">
        <Media announcement={announcement} />
        {overlay && (
          <div
            className={cn(
              "absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent pb-[14px] pt-[40px]",
              padding,
            )}
          >
            {heading}
          </div>
        )}
      </div>

      <div
        className={cn(
          "flex min-h-0 shrink-0 flex-col",
          compact ? "gap-[12px] pb-[14px]" : "gap-[16px] pb-[20px]",
          compact && media ? "pt-[12px]" : "pt-[16px]",
          padding,
        )}
      >
        {!overlay && heading}
        {body.trim() && (
          <div
            className={cn(
              "flex flex-col gap-[4px] overflow-y-auto break-words text-text-secondary",
              compact
                ? "max-h-[160px] text-body leading-[1.45]"
                : "max-h-[34vh] text-label leading-[1.5]",
              centered && "text-center",
            )}
          >
            {renderMarkdown(body, onLink)}
          </div>
        )}
        {buttons.length > 0 && (
          <DialogActions className="shrink-0 !flex-nowrap">
            {buttons.map((button, index) => (
              <DialogButton
                key={`${index}-${button.label}`}
                variant={index === buttons.length - 1 ? "primary" : "secondary"}
                onClick={() => onButton(button)}
                className={cn(
                  "!min-w-0",
                  compact && "!h-[36px] px-[10px] !text-body",
                )}
              >
                {button.label}
              </DialogButton>
            ))}
          </DialogActions>
        )}
      </div>
    </div>
  );
}

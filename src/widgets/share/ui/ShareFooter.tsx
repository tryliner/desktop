import { type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import CheckIcon from "~icons/ph/check-bold";
import LinkIcon from "~icons/ph/link-simple-bold";
import SendIcon from "~icons/ph/paper-plane-tilt-fill";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { MORPH_FADE, MorphLabel } from "@/shared/ui";

export const SHARE_BUTTON =
  "relative h-[42px] min-w-0 cursor-pointer overflow-hidden rounded-[12px] border-0 px-0 text-[14px] font-[600] outline-none transition-[flex-grow,margin,opacity,background-color,scale] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:cursor-default disabled:active:scale-100";
const PRIMARY = "bg-btn-primary-bg text-btn-primary-text hover:opacity-90";
const PLAIN = "bg-fill text-text-primary hover:bg-fill-strong";

export interface FooterAction {
  id: string;
  label: string;
  grow?: number;
  primary?: boolean;
  busy?: boolean;
  onClick: () => void;
}

export function FooterRow({
  id,
  actions,
  children,
}: {
  id: string;
  actions?: FooterAction[];
  children?: ReactNode;
}) {
  return (
    <div className="relative h-[42px] shrink-0">
      <AnimatePresence initial={false}>
        <motion.div
          key={id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, pointerEvents: "auto" }}
          exit={{ opacity: 0, pointerEvents: "none" }}
          transition={MORPH_FADE}
          className="absolute inset-0 flex"
        >
          {actions
            ? actions.map((action, index) => (
                <button
                  key={action.id}
                  type="button"
                  disabled={action.busy}
                  onClick={action.onClick}
                  style={{
                    flexGrow: action.grow ?? 1,
                    marginLeft: index ? 8 : 0,
                  }}
                  className={cn(
                    SHARE_BUTTON,
                    "basis-0",
                    action.primary ? PRIMARY : PLAIN,
                    action.busy && "opacity-60",
                  )}
                >
                  <MorphLabel id={action.label}>{action.label}</MorphLabel>
                </button>
              ))
            : children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function SendAndCopy({
  sendLabel,
  sendKey,
  canSend,
  busy,
  sent,
  copied,
  retries,
  onSend,
  onCopy,
}: {
  sendLabel: string;
  sendKey: string;
  canSend: boolean;
  busy: boolean;
  sent: boolean;
  copied: boolean;
  retries: boolean;
  onSend: () => void;
  onCopy: () => void;
}) {
  const { t } = useTranslation();
  const LinkGlyph = copied ? CheckIcon : LinkIcon;
  const linkLabel = t(
    copied ? "common.link_copied" : retries ? "share.retry_load" : "share.copy",
  );
  return (
    <>
      <button
        type="button"
        disabled={!canSend || busy}
        aria-hidden={!canSend}
        onClick={onSend}
        className={cn(
          SHARE_BUTTON,
          PRIMARY,
          "basis-0",
          canSend ? "mr-[8px] grow" : "mr-0 grow-0 opacity-0",
        )}
      >
        <MorphLabel id={sendKey}>
          {sent ? (
            <CheckIcon width={15} height={15} />
          ) : (
            <SendIcon width={16} height={16} />
          )}
          {sendLabel}
        </MorphLabel>
      </button>
      <button
        type="button"
        aria-label={linkLabel}
        onClick={onCopy}
        className={cn(
          SHARE_BUTTON,
          PLAIN,
          "basis-[42px]",
          canSend ? "grow-0" : "grow",
        )}
      >
        <MorphLabel id={canSend ? `glyph:${copied}` : linkLabel}>
          <LinkGlyph
            width={17}
            height={17}
            className={copied ? "text-accent-brand-text" : undefined}
          />
          {canSend ? null : linkLabel}
        </MorphLabel>
      </button>
    </>
  );
}

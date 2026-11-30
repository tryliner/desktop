import type { ReactNode } from "react";
import { CloseLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import Dialog from "@/shared/ui/Dialog";

interface FriendsModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  count?: number;
  children: ReactNode;
}

export function FriendsModalShell({
  open,
  onClose,
  title,
  count,
  children,
}: FriendsModalShellProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
      maxWidth={440}
      zIndex={260}
      animateHeight
      backdropClassName="bg-black/40 !backdrop-blur-none"
      className="pt-[20px] !bg-[#f5f5f7] dark:!bg-[#161618] !backdrop-blur-none !backdrop-saturate-100"
    >
      <div className="flex min-h-0 flex-col px-[20px] pb-[20px]">
        <div className="flex items-baseline gap-2.5 pr-9">
          <h2 className="m-0 truncate text-[22px] leading-[1.2] font-[700] tracking-[-0.02em] text-text-primary">
            {title}
          </h2>
          {count ? (
            <span className="shrink-0 text-label font-[500] text-text-tertiary tabular-nums">
              {count}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={t("common.close")}
          onClick={onClose}
          className="absolute top-[10px] right-[10px] z-10 inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-[9px] border-0 bg-transparent p-0 text-text-tertiary transition-colors duration-150 hover:bg-fill hover:text-text-primary"
        >
          <CloseLine size={17} />
        </button>
        {children}
      </div>
    </Dialog>
  );
}

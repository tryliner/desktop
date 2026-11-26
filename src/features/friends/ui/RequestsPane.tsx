import { AnimatePresence } from "framer-motion";
import TrayIcon from "~icons/ph/tray-bold";
import { useTranslation } from "@/languages";
import { useEdgeFade } from "../hooks/useEdgeFade";
import type { FriendPerson, RequestEntry } from "../model/types";
import {
  EmptyState,
  FailedState,
  SkeletonRows,
  type LoadStatus,
} from "./PersonList";
import { IncomingRow, OutgoingRow } from "./PersonRows";

export interface IncomingItem {
  entry: RequestEntry;
  accepted: boolean;
}

interface RequestsPaneProps {
  incoming: IncomingItem[];
  outgoing: RequestEntry[];
  status: LoadStatus;
  onAccept: (userId: string) => void;
  onDecline: (userId: string) => void;
  onCancel: (userId: string) => void;
  onUndo?: (userId: string) => void;
  onOpen?: (person: FriendPerson) => void;
  onRetry: () => void;
}

function SectionTitle({ title, count }: { title: string; count: number }) {
  return (
    <div className="mt-3 mb-1 flex items-center gap-1.5 px-2 text-caption font-[500] text-text-tertiary first:mt-1">
      <span>{title}</span>
      <span className="tabular-nums opacity-70">{count}</span>
    </div>
  );
}

export function RequestsPane({
  incoming,
  outgoing,
  status,
  onAccept,
  onDecline,
  onCancel,
  onOpen,
  onRetry,
}: RequestsPaneProps) {
  const { t } = useTranslation();
  const fade = useEdgeFade();
  const visibleIncoming = incoming.filter((item) => !item.accepted);
  const empty = visibleIncoming.length === 0 && outgoing.length === 0;

  if (status === "loading" && empty) return <SkeletonRows />;
  if (status === "failed" && empty) return <FailedState onRetry={onRetry} />;
  if (empty) {
    return (
      <EmptyState
        icon={<TrayIcon width={22} height={22} />}
        title={t("friends.empty_requests_title")}
        text={t("friends.empty_requests_text")}
      />
    );
  }

  return (
    <div
      ref={fade.ref}
      style={fade.style}
      onScroll={fade.onScroll}
      className="mt-2 -mx-2 -mb-2 max-h-[420px] overflow-y-auto"
    >
      <div className="flex flex-col">
        {visibleIncoming.length > 0 ? (
          <>
            <SectionTitle
              title={t("friends.section_incoming")}
              count={visibleIncoming.length}
            />
            <div className="relative flex flex-col gap-0.5">
              <AnimatePresence initial={false}>
                {visibleIncoming.map((item) => (
                  <IncomingRow
                    key={item.entry.user.id}
                    entry={item.entry}
                    onAccept={onAccept}
                    onDecline={onDecline}
                    onOpen={onOpen}
                  />
                ))}
              </AnimatePresence>
            </div>
          </>
        ) : null}
        {outgoing.length > 0 ? (
          <>
            <SectionTitle
              title={t("friends.section_outgoing")}
              count={outgoing.length}
            />
            <div className="relative flex flex-col gap-0.5">
              <AnimatePresence initial={false}>
                {outgoing.map((entry) => (
                  <OutgoingRow
                    key={entry.user.id}
                    entry={entry}
                    onCancel={onCancel}
                    onOpen={onOpen}
                  />
                ))}
              </AnimatePresence>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

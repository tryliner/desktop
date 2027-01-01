import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type SVGProps,
} from "react";
import InfoIcon from "~icons/ph/info-bold";
import LockIcon from "~icons/ph/lock-simple-bold";
import MagnifierIcon from "~icons/ph/magnifying-glass-bold";
import SendIcon from "~icons/ph/paper-plane-tilt-bold";
import UsersIcon from "~icons/ph/users-bold";
import OfflineIcon from "~icons/ph/wifi-slash-bold";
import CloseIcon from "~icons/ph/x-bold";
import { useAuthStore } from "@/entities/session";
import {
  matchesQuery,
  personName,
  useFriendsStore,
  useOnlineFirstFriends,
} from "@/features/friends";
import { useTranslation } from "@/languages";
import type { SharedItem } from "@/shared/api/endpoints/shares";
import { useOnline } from "@/shared/hooks/useOnline";
import { useShareStore } from "@/shared/share/shareStore";
import { Dialog, MorphHeight } from "@/shared/ui";
import { recallFriendCount, rememberFriendCount } from "../model/friendCount";
import { useShareDelivery } from "../model/useShareDelivery";
import { FriendGrid } from "./FriendGrid";
import { FriendTile } from "./FriendTile";
import { FooterRow, SendAndCopy, type FooterAction } from "./ShareFooter";
import { ShareArt } from "./ShareArt";

const SEARCH_FROM = 11;
const SKELETON_TILES = 5;
const SKELETON_FILL = 15;
const ROW_HEIGHT = 96;
const LIST_PADDING = 20;
const LIST_HEIGHT = 316;
const LIST_MASK =
  "linear-gradient(transparent, black 18px, black calc(100% - 18px), transparent)";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

function Blank({
  icon: Glyph,
  title,
  text,
  tall = false,
}: {
  icon: Icon;
  title: string;
  text?: string;
  tall?: boolean;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center px-[36px] text-center"
      style={{ height: tall ? LIST_HEIGHT : 178 }}
    >
      <Glyph
        width={24}
        height={24}
        className="mb-[12px] shrink-0 text-text-secondary"
      />
      <b className="text-[15px] leading-[20px] font-[600] text-text-primary">
        {title}
      </b>
      {text ? (
        <span className="mt-[3px] text-[13px] leading-[18px] font-[500] text-text-secondary">
          {text}
        </span>
      ) : null}
    </div>
  );
}

function Skeleton({ count }: { count: number }) {
  return (
    <div
      aria-hidden
      className="grid grid-cols-5 gap-x-[8px] gap-y-[16px] py-[18px]"
    >
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="flex flex-col items-center gap-[7px]">
          <span className="size-[56px] rounded-[16px] bg-fill" />
          <span className="flex h-[17px] items-center">
            <span className="h-[8px] w-[38px] rounded-[4px] bg-fill" />
          </span>
        </span>
      ))}
    </div>
  );
}

function ShareBody({
  item,
  startsPrivate,
  open,
  onClose,
}: {
  item: SharedItem;
  startsPrivate: boolean;
  open: boolean;
  onClose: () => void;
}) {
  const { t, locale } = useTranslation();
  const online = useOnline();
  const { entries, status } = useOnlineFirstFriends(open, true);
  const cursor = useFriendsStore((state) => state.friendsCursor);
  const loadFriends = useFriendsStore((state) => state.load);
  const username = useAuthStore((state) => state.user?.username);
  const userId = useAuthStore((state) => state.user?.id);
  const total = useFriendsStore((state) => state.friendsTotal);
  const [expected] = useState(
    () => recallFriendCount(userId) ?? SKELETON_TILES,
  );
  const [query, setQuery] = useState("");
  const wanted = useDeferredValue(query);
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  const delivery = useShareDelivery({ item, startsPrivate, open, onClose });
  const { phase, marks, refused } = delivery;

  useEffect(() => {
    if (open && cursor) void useFriendsStore.getState().loadMoreFriends();
  }, [open, cursor]);

  useEffect(() => {
    if (userId && status === "ready") rememberFriendCount(userId, total);
  }, [userId, status, total]);

  const only = entries.length === 1 ? entries[0]! : null;
  const isPicked = (id: string) =>
    picked ? picked.has(id) : only?.user.id === id && online;
  const recipients = entries.filter(({ user }) => isPicked(user.id));
  const found = useMemo(
    () => entries.filter(({ user }) => matchesQuery(user, wanted)),
    [entries, wanted],
  );
  const missed = recipients.filter(({ user }) => marks[user.id] === "failed");
  const strangers = recipients.filter(
    ({ user }) => marks[user.id] === "stranger",
  );

  const canPick = online && phase === "pick";
  const toggle = (id: string) => {
    if (!canPick) return;
    setPicked((current) => {
      const next = new Set(current ?? (only ? [only.user.id] : []));
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  const body =
    refused ??
    (entries.length > 0
      ? only
        ? "one"
        : found.length > 0
          ? "grid"
          : "missing"
      : status === "loading"
        ? "loading"
        : status === "failed"
          ? "failed"
          : "nobody");

  const count = !online && phase === "pick" ? 0 : recipients.length;
  const canSend = count > 0 && !refused;
  const label =
    phase === "sent"
      ? { key: "sent", text: t("share.sent") }
      : phase === "sending"
        ? { key: "sending", text: t("share.sending") }
        : only
          ? { key: "one", text: t("share.send") }
          : { key: `many:${count}`, text: t("share.send_to", { count }) };
  const lastLabel = useRef(label);
  if (canSend) lastLabel.current = label;
  const shownLabel = lastLabel.current;

  const note = (() => {
    if (phase === "private") {
      return delivery.publishFailed
        ? {
            id: "publish-failed",
            icon: InfoIcon,
            title: t("share.publish_failed"),
            text: t("share.publish_failed_hint"),
          }
        : {
            id: "private",
            icon: LockIcon,
            title: t("share.private"),
            text: t("share.private_hint"),
          };
    }
    if (phase === "missed") {
      const nobody = missed.length === recipients.length;
      return {
        id: `missed:${missed.length}`,
        icon: InfoIcon,
        title: nobody
          ? t("share.failed")
          : missed.length === 1
            ? t("share.missed_one", { name: personName(missed[0]!.user) })
            : t("share.missed_many"),
        text: t(nobody ? "share.missed_all" : "share.missed_hint"),
      };
    }
    if (phase === "strangers") {
      return {
        id: "strangers",
        icon: UsersIcon,
        title:
          strangers.length === 1
            ? t("share.stranger_one", {
                name: personName(strangers[0]!.user),
              })
            : t("share.stranger_many"),
        text: t("share.stranger_hint"),
      };
    }
    if (!online && entries.length > 0) {
      return {
        id: "offline",
        icon: OfflineIcon,
        title: t("share.offline"),
        text: t("share.offline_hint"),
      };
    }
    return null;
  })();

  const copyAction: FooterAction = {
    id: "copy",
    label: t(
      delivery.copied === "item"
        ? "common.link_copied"
        : delivery.manualUrl
          ? "share.retry_load"
          : "share.copy",
    ),
    onClick: delivery.copyItem,
  };
  const done: FooterAction = {
    id: "done",
    label: t("share.done"),
    onClick: onClose,
  };

  const footer: { id: string; actions?: FooterAction[] } = (() => {
    if (refused === "closed") {
      return {
        id: "closed",
        actions: [{ ...done, label: t("share.got_it") }],
      };
    }
    if (phase === "private") {
      return {
        id: "private",
        actions: [
          {
            id: "publish",
            label: t(
              delivery.intent === "send"
                ? "share.publish_send"
                : "share.publish_copy",
            ),
            grow: 2.2,
            primary: true,
            busy: delivery.publishing,
            onClick: () => void delivery.publish(recipients),
          },
          {
            id: "cancel",
            label: t("common.cancel"),
            busy: delivery.publishing,
            onClick: delivery.backToPick,
          },
        ],
      };
    }
    if (phase === "missed") {
      return {
        id: "missed",
        actions: [
          {
            id: "again",
            label: t("share.again"),
            primary: true,
            onClick: () => delivery.send(recipients),
          },
          done,
        ],
      };
    }
    if (phase === "strangers") return { id: "strangers", actions: [done] };
    if (body === "failed") {
      return {
        id: "failed",
        actions: [
          {
            id: "retry",
            label: t("share.retry_load"),
            primary: true,
            onClick: () => void loadFriends(),
          },
          copyAction,
        ],
      };
    }
    if (body === "nobody" && username) {
      return {
        id: "nobody",
        actions: [
          copyAction,
          {
            id: "invite",
            label: t(
              delivery.copied === "invite"
                ? "common.link_copied"
                : "share.invite",
            ),
            primary: true,
            onClick: () => delivery.copyInvite(username),
          },
        ],
      };
    }
    return { id: "main" };
  })();

  const kind = t(`share.kind_${item.kind}`);
  const tileOf = (size: number) => (entry: (typeof entries)[number]) => (
    <FriendTile
      entry={entry}
      size={size}
      picked={isPicked(entry.user.id)}
      mark={marks[entry.user.id]}
      disabled={!online}
      onToggle={toggle}
    />
  );
  const searchable =
    (body === "loading" ? expected : entries.length) >= SEARCH_FROM && !refused;
  const tiles = searchable ? SKELETON_FILL : Math.max(1, expected);
  const roof =
    body === "loading" && !searchable
      ? Math.ceil(tiles / 5) * ROW_HEIGHT + LIST_PADDING
      : LIST_HEIGHT;

  return (
    <div className="flex min-h-0 flex-col p-[20px]">
      <div className="flex shrink-0 items-center gap-[14px]">
        <ShareArt
          kind={item.kind}
          artworkUrl={item.artworkUrl}
          size={56}
          radius={10}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
          <h2 className="m-0 line-clamp-2 text-[17px] leading-[21px] font-[600] text-text-primary">
            {item.title}
          </h2>
          <span
            lang={locale}
            className="truncate text-[13px] leading-[18px] font-[500] text-text-secondary"
          >
            {item.subtitle ? `${kind} · ${item.subtitle}` : kind}
          </span>
        </div>
        <button
          type="button"
          aria-label={t("common.close")}
          onClick={onClose}
          className="-mt-[2px] -mr-[8px] flex size-[32px] shrink-0 cursor-pointer items-center justify-center self-start rounded-[10px] border-0 bg-transparent p-0 text-text-secondary transition-colors duration-150 hover:bg-fill hover:text-text-primary"
        >
          <CloseIcon width={15} height={15} />
        </button>
      </div>

      <MorphHeight id={searchable ? "search" : "plain"}>
        {searchable ? (
          <label className="mt-[18px] flex h-[38px] items-center gap-[10px] rounded-[12px] bg-fill px-[12px] text-text-tertiary">
            <MagnifierIcon width={15} height={15} className="shrink-0" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("share.find")}
              spellCheck={false}
              className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[14px] font-[500] text-text-primary outline-none placeholder:text-text-tertiary"
            />
          </label>
        ) : null}
      </MorphHeight>

      <div
        className="-mx-[20px] shrink-0 overflow-y-auto overscroll-contain px-[20px] transition-[min-height,max-height] duration-300 ease-out motion-reduce:transition-none"
        style={{
          minHeight: searchable ? LIST_HEIGHT : 0,
          maxHeight: roof,
          maskImage: LIST_MASK,
          WebkitMaskImage: LIST_MASK,
        }}
      >
        <MorphHeight id={body}>
          {body === "loading" ? (
            <Skeleton count={tiles} />
          ) : body === "one" && only ? (
            <div className="mx-auto w-[160px] py-[26px]">
              {tileOf(96)(only)}
            </div>
          ) : body === "grid" ? (
            <div className={query ? "min-h-[178px]" : undefined}>
              <FriendGrid entries={found} renderTile={tileOf(56)} />
            </div>
          ) : body === "missing" ? (
            <Blank icon={MagnifierIcon} title={t("share.not_found")} tall />
          ) : body === "nobody" ? (
            <Blank
              icon={UsersIcon}
              title={t("share.nobody")}
              text={t("share.nobody_hint")}
            />
          ) : body === "failed" ? (
            <Blank
              icon={InfoIcon}
              title={t("share.load_failed")}
              text={t("share.load_failed_hint")}
            />
          ) : body === "closed" ? (
            <Blank
              icon={LockIcon}
              title={t("share.closed")}
              text={t("share.closed_hint")}
            />
          ) : (
            <Blank
              icon={SendIcon}
              title={t("share.cannot")}
              text={t("share.cannot_hint")}
            />
          )}
        </MorphHeight>
      </div>

      <MorphHeight id={delivery.manualUrl ? "manual" : (note?.id ?? "quiet")}>
        {delivery.manualUrl ? (
          <div className="pb-[18px]">
            <input
              readOnly
              value={delivery.manualUrl}
              aria-label={t("share.copy")}
              onFocus={(event) => event.currentTarget.select()}
              onClick={(event) => event.currentTarget.select()}
              className="h-[38px] w-full rounded-[12px] border-0 bg-fill px-[12px] text-[14px] font-[500] text-text-primary outline-none select-text"
            />
            <p
              role="alert"
              className="m-0 mt-[8px] text-[13px] leading-[18px] font-[500] text-text-secondary"
            >
              {t("share.manual")}
            </p>
          </div>
        ) : note ? (
          <div className="pb-[18px]">
            <div
              role="status"
              className="flex gap-[12px] rounded-[14px] bg-fill px-[14px] py-[12px]"
            >
              <note.icon
                width={18}
                height={18}
                className="mt-[1px] shrink-0 text-text-secondary"
              />
              <span className="flex min-w-0 flex-col gap-[1px]">
                <b className="text-[14px] leading-[19px] font-[600] text-text-primary">
                  {note.title}
                </b>
                <span className="text-[13px] leading-[18px] font-[500] text-text-secondary">
                  {note.text}
                </span>
              </span>
            </div>
          </div>
        ) : null}
      </MorphHeight>

      <FooterRow id={footer.id} actions={footer.actions}>
        <SendAndCopy
          sendLabel={shownLabel.text}
          sendKey={shownLabel.key}
          canSend={canSend}
          busy={phase === "sending" || phase === "sent"}
          sent={phase === "sent"}
          copied={delivery.copied === "item"}
          retries={Boolean(delivery.manualUrl)}
          onSend={() => delivery.send(recipients)}
          onCopy={delivery.copyItem}
        />
      </FooterRow>
    </div>
  );
}

export function ShareModal() {
  const open = useShareStore((state) => state.open);
  const item = useShareStore((state) => state.item);
  const isPrivate = useShareStore((state) => state.isPrivate);
  const session = useShareStore((state) => state.session);
  const close = useShareStore((state) => state.close);

  if (!item) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? close() : undefined)}
      maxWidth={440}
      zIndex={260}
      backdropClassName="bg-black/40 !backdrop-blur-none"
      className="!bg-[#f5f5f7] !shadow-none !backdrop-blur-none !backdrop-saturate-100 dark:!bg-[#161618]"
    >
      <ShareBody
        key={session}
        item={item}
        startsPrivate={isPrivate}
        open={open}
        onClose={close}
      />
    </Dialog>
  );
}

import { useEffect, useRef } from "react";
import { DiscordFill, GoogleFill } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { useDiscordConnection, useMyBadges } from "@/features/discord";
import { LinerBadges } from "@/entities/badge";
import { ToggleSwitch } from "@/shared/ui";
import type { AccountConnection } from "@/shared/api";
import { Tile, TileRow } from "./AccountTiles";

function Waiting({ onCancel }: { onCancel: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      {t("settings.account.methods.waiting_short")}{" "}
      <button
        type="button"
        onClick={onCancel}
        className="cursor-pointer border-0 bg-transparent p-0 text-caption font-[500] text-text-secondary underline-offset-2 hover:text-text-primary hover:underline"
      >
        {t("common.cancel")}
      </button>
    </>
  );
}

export function GoogleMethodRow({
  connection,
  waiting,
  busy,
  onConnect,
  onDisconnect,
  onCancel,
}: {
  connection: AccountConnection | undefined;
  waiting: boolean;
  busy: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const account = connection?.account ?? null;
  const available = Boolean(connection?.available);
  const locked = Boolean(connection?.onlySignInMethod);

  const description = account ? (
    locked ? (
      t("settings.account.methods.only_method", { name: account.username })
    ) : (
      account.username
    )
  ) : waiting ? (
    <Waiting onCancel={onCancel} />
  ) : connection && !available ? (
    t("settings.account.methods.unavailable")
  ) : (
    t("settings.account.methods.not_connected")
  );

  return (
    <TileRow
      tile={
        <Tile>
          <GoogleFill size={18} />
        </Tile>
      }
      title="Google"
      description={description}
      control={
        <ToggleSwitch
          checked={Boolean(account) || waiting}
          disabled={busy || locked || (!account && !available)}
          ariaLabel="Google"
          onChange={(next) =>
            next
              ? onConnect()
              : waiting && !account
                ? onCancel()
                : onDisconnect()
          }
        />
      }
    />
  );
}

export function DiscordMethodRow({
  locked,
  onChange,
  onDisconnect,
}: {
  locked: boolean;
  onChange: () => void;
  onDisconnect: () => void;
}) {
  const { t } = useTranslation();
  const discord = useDiscordConnection();
  const linked = discord.connection;
  const badges = useMyBadges(linked?.username ?? null);
  const changed = useRef(onChange);
  changed.current = onChange;
  const linkedName = linked?.username ?? null;

  useEffect(() => {
    changed.current();
  }, [linkedName]);

  const handle = linked ? `@${linked.username}` : null;
  const description = handle ? (
    locked ? (
      t("settings.account.methods.only_method", { name: handle })
    ) : badges.length > 0 ? (
      `${handle} · ${badges.map((badge) => badge.name).join(", ")}`
    ) : (
      handle
    )
  ) : discord.waiting ? (
    <Waiting onCancel={discord.cancel} />
  ) : (
    t("settings.account.methods.not_connected")
  );

  return (
    <TileRow
      tile={
        <Tile>
          <DiscordFill size={18} />
        </Tile>
      }
      title={
        <>
          <span className="truncate">Discord</span>
          <LinerBadges badges={badges} size={16} />
        </>
      }
      description={description}
      control={
        discord.signedIn ? (
          <ToggleSwitch
            checked={Boolean(linked) || discord.waiting}
            disabled={discord.busy || discord.loading || locked}
            ariaLabel="Discord"
            onChange={(next) =>
              next
                ? void discord.connect()
                : discord.waiting && !linked
                  ? discord.cancel()
                  : onDisconnect()
            }
          />
        ) : null
      }
    />
  );
}

export function useDiscordActions() {
  const { t } = useTranslation();
  const discord = useDiscordConnection();
  return {
    disconnect: () => discord.disconnect(),
    error: discord.error
      ? t(`settings.connectors.discord.${discord.error}`)
      : null,
  };
}

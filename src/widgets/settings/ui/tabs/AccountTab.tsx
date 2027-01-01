import { useState } from "react";
import { LockLine, MailLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { useAuthStore } from "@/entities/session";
import { SettingRow, SettingSection } from "../controls";
import { AccountConfirmDialog } from "./AccountConfirmDialog";
import { AccountDeleteDialog } from "./AccountDeleteDialog";
import { AccountDevicesSection } from "./AccountDevicesSection";
import { AccountEmailDialog } from "./AccountEmailDialog";
import {
  DiscordMethodRow,
  GoogleMethodRow,
  useDiscordActions,
} from "./AccountMethodRows";
import { AccountMiniProfile } from "./AccountMiniProfile";
import { AccountPasswordDialog } from "./AccountPasswordDialog";
import { AccountCaption, PlainPill, Tile, TileRow } from "./AccountTiles";
import { formatDay } from "./accountFormat";
import {
  useAccountConnections,
  type ConnectionError,
} from "./useAccountConnections";

const CONNECTION_ERROR_KEYS: Record<ConnectionError, string> = {
  not_configured: "settings.account.methods.errors.not_configured",
  last_method: "settings.account.methods.errors.last_method",
  timeout: "settings.account.methods.errors.timeout",
  failed: "settings.account.methods.errors.failed",
};

type OpenDialog =
  | "email"
  | "password"
  | "delete"
  | "disconnect-google"
  | "disconnect-discord"
  | null;

export function AccountTab({ searchQuery }: { searchQuery?: string }) {
  const { t, locale } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);
  const connections = useAccountConnections();
  const discordActions = useDiscordActions();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [devicesKey, setDevicesKey] = useState(0);

  if (!user) {
    return (
      <SettingSection>
        <SettingRow
          title={t("settings.profile.sign_in")}
          description={t("settings.profile.not_signed_in")}
          searchQuery={searchQuery}
        />
      </SettingSection>
    );
  }

  const hasPassword = user.hasPassword !== false;
  const handle = user.username ? `@${user.username}` : user.email;
  const google = connections.items?.find((item) => item.provider === "google");
  const discord = connections.items?.find(
    (item) => item.provider === "discord",
  );
  const methodsError = connections.error
    ? t(CONNECTION_ERROR_KEYS[connections.error.kind])
    : discordActions.error;

  const passwordDescription = !hasPassword
    ? t("settings.account.password.not_set")
    : user.passwordChangedAt
      ? t("settings.account.password.changed", {
          date: formatDay(user.passwordChangedAt, locale),
        })
      : t("settings.account.password.never_changed");

  const disconnectProvider =
    dialog === "disconnect-google"
      ? "Google"
      : dialog === "disconnect-discord"
        ? "Discord"
        : null;

  return (
    <div className="flex flex-col gap-[22px]">
      {!searchQuery?.trim() ? <AccountMiniProfile /> : null}

      <div className="flex flex-col gap-[8px]">
        <SettingSection label={t("settings.account.sign_in_title")}>
          <TileRow
            tile={
              <Tile>
                <MailLine size={18} />
              </Tile>
            }
            title={t("settings.account.email.title")}
            description={
              hasPassword
                ? user.email
                : t("settings.account.email.needs_password", {
                    email: user.email,
                  })
            }
            control={
              hasPassword ? (
                <PlainPill
                  label={t("settings.account.change")}
                  onClick={() => setDialog("email")}
                />
              ) : null
            }
          />
          <TileRow
            tile={
              <Tile>
                <LockLine size={18} />
              </Tile>
            }
            title={t("settings.account.password.title")}
            description={passwordDescription}
            control={
              <PlainPill
                label={
                  hasPassword
                    ? t("settings.account.change")
                    : t("settings.account.password.set")
                }
                onClick={() => setDialog("password")}
              />
            }
          />
          <GoogleMethodRow
            connection={google}
            waiting={connections.waitingFor === "google"}
            busy={connections.busy === "google"}
            onConnect={() => void connections.connect("google")}
            onDisconnect={() => setDialog("disconnect-google")}
            onCancel={connections.cancel}
          />
          <DiscordMethodRow
            locked={Boolean(discord?.onlySignInMethod)}
            onChange={() => void connections.reload()}
            onDisconnect={() => setDialog("disconnect-discord")}
          />
        </SettingSection>
        {methodsError ? (
          <AccountCaption tone="danger">{methodsError}</AccountCaption>
        ) : null}
      </div>

      <AccountDevicesSection reloadKey={devicesKey} />

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setDialog("delete")}
          className="cursor-pointer border-0 bg-transparent p-0 text-body font-[500] text-[#ff3b30] transition-opacity hover:opacity-80 dark:text-[#ff453a]"
        >
          {t("settings.account.delete.link")}
        </button>
      </div>

      <AccountEmailDialog
        open={dialog === "email"}
        currentEmail={user.email}
        onClose={() => setDialog(null)}
        onChanged={(next) => {
          setUser(next);
          setDialog(null);
        }}
      />
      <AccountPasswordDialog
        open={dialog === "password"}
        hasPassword={hasPassword}
        email={user.email}
        onClose={() => setDialog(null)}
        onChanged={() => {
          setUser({
            ...user,
            hasPassword: true,
            passwordChangedAt: new Date().toISOString(),
          });
          setDevicesKey((key) => key + 1);
          void connections.reload();
          setDialog(null);
        }}
      />
      <AccountConfirmDialog
        open={disconnectProvider !== null}
        title={t("settings.account.methods.disconnect_title", {
          provider: disconnectProvider ?? "",
        })}
        description={
          dialog === "disconnect-discord"
            ? t("settings.account.methods.disconnect_discord_description")
            : t("settings.account.methods.disconnect_description", {
                provider: disconnectProvider ?? "",
              })
        }
        confirmLabel={t("settings.connectors.disconnect")}
        onClose={() => setDialog(null)}
        onConfirm={() => {
          if (dialog === "disconnect-google") {
            void connections.disconnect("google");
          } else {
            void discordActions.disconnect().then(() => connections.reload());
          }
          setDialog(null);
        }}
      />
      <AccountDeleteDialog
        open={dialog === "delete"}
        hasPassword={hasPassword}
        handle={handle}
        onClose={() => setDialog(null)}
        onDeleted={() => {
          setDialog(null);
          void logout();
        }}
      />
    </div>
  );
}

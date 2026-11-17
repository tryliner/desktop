import { useCallback, useEffect, useState } from "react";
import {
  AndroidLine,
  AppleLine,
  CellphoneLine,
  ComputerLine,
  ExitLine,
  LinuxLine,
  WindowsLine,
} from "@mingcute/react";
import { useTranslation } from "@/languages";
import { api, type AccountSession } from "@/shared/api";
import { ConfirmPill } from "@/shared/ui";
import { SettingSection } from "../controls";
import { ExpandingAction, PlainPill, Tile, TileRow } from "./AccountTiles";
import {
  deviceShortName,
  deviceTitle,
  formatAgo,
  formatDay,
} from "./accountFormat";

type DevicesState =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; items: AccountSession[] };

function DeviceIcon({ device }: { device: AccountSession["device"] }) {
  if (device.os === "windows") return <WindowsLine size={18} />;
  if (device.os === "macos") return <AppleLine size={18} />;
  if (device.os === "ios") return <CellphoneLine size={18} />;
  if (device.os === "android") return <AndroidLine size={18} />;
  if (device.os === "linux") return <LinuxLine size={18} />;
  return <ComputerLine size={18} />;
}

export function AccountDevicesSection({ reloadKey }: { reloadKey: number }) {
  const { t, locale } = useTranslation();
  const [state, setState] = useState<DevicesState>({ kind: "loading" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const answer = await api.fetchAccountSessions();
      setState({ kind: "ready", items: answer.items });
    } catch {
      setState({ kind: "failed" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      setState({ kind: "failed" });
    } finally {
      setBusy(false);
      await load();
    }
  };

  const others =
    state.kind === "ready" ? state.items.filter((item) => !item.current) : [];

  return (
    <SettingSection
      label={t("settings.account.devices.title")}
      action={
        others.length > 0 ? (
          <ExpandingAction
            icon={<ExitLine size={16} />}
            label={t("settings.account.devices.end_others")}
            confirmLabel={t("settings.account.devices.end_others_count", {
              count: others.length,
            })}
            onConfirm={() => void run(() => api.endOtherAccountSessions())}
            disabled={busy}
          />
        ) : undefined
      }
    >
      {state.kind === "loading" ? (
        <TileRow
          tile={
            <Tile>
              <ComputerLine size={18} />
            </Tile>
          }
          title={t("settings.account.devices.loading")}
        />
      ) : state.kind === "failed" ? (
        <TileRow
          tile={
            <Tile>
              <ComputerLine size={18} />
            </Tile>
          }
          title={t("settings.account.devices.failed")}
          control={
            <PlainPill
              label={t("settings.account.devices.retry")}
              onClick={() => {
                setState({ kind: "loading" });
                void load();
              }}
            />
          }
        />
      ) : (
        state.items.map((item) => {
          const since = formatDay(item.signedInAt, locale);
          return (
            <TileRow
              key={item.id}
              tile={
                <Tile>
                  <DeviceIcon device={item.device} />
                </Tile>
              }
              title={
                <span className="truncate">
                  {deviceTitle(
                    item.device,
                    t("settings.account.devices.unknown"),
                  )}
                </span>
              }
              description={
                item.current
                  ? t("settings.account.devices.this_device_since", {
                      date: since,
                    })
                  : t("settings.account.devices.signed_in", { date: since })
              }
              control={
                item.current ? (
                  <span className="text-body text-text-tertiary">
                    {t("settings.account.devices.now")}
                  </span>
                ) : (
                  <ConfirmPill
                    label={formatAgo(item.lastActiveAt, locale)}
                    actionLabel={t("settings.account.devices.end")}
                    confirmLabel={t("settings.account.devices.end_named", {
                      device: deviceShortName(
                        item.device,
                        t("settings.account.devices.unknown"),
                      ),
                    })}
                    onConfirm={() =>
                      void run(() => api.endAccountSession(item.id))
                    }
                    disabled={busy}
                  />
                )
              }
            />
          );
        })
      )}
    </SettingSection>
  );
}

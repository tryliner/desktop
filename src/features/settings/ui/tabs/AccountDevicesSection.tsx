import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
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
import { api, resolveApiErrorMessage, type AccountSession } from "@/shared/api";
import { ConfirmPill, useToast } from "@/shared/ui";
import { SettingSection } from "../controls";
import { useAuthStore } from "@/entities/session";
import {
  useAccountCacheStore,
  useCachedAccount,
} from "../../store/accountCacheStore";
import {
  ExpandingAction,
  PlainPill,
  ROLL_EASE,
  Tile,
  TileRow,
} from "./AccountTiles";
import {
  deviceShortName,
  deviceTitle,
  formatAgo,
  formatDay,
} from "./accountFormat";
import { logger } from "@/shared/utils/logger";

type DevicesState =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; items: AccountSession[] };

function useDevicesState() {
  const userId = useAuthStore((state) => state.user?.id);
  const cached = useCachedAccount(userId, "sessions");
  const setSessions = useAccountCacheStore((state) => state.setSessions);
  const [status, setStatus] = useState<"loading" | "failed" | "fresh">(
    "loading",
  );

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const answer = await api.fetchAccountSessions();
      setSessions(userId, answer.items);
      setStatus("fresh");
    } catch {
      setStatus("failed");
    }
  }, [userId, setSessions]);

  const state: DevicesState =
    status === "failed" && !cached
      ? { kind: "failed" }
      : cached
        ? { kind: "ready", items: cached }
        : { kind: "loading" };

  return {
    state,
    load,
    setLoading: () => setStatus("loading"),
    setFailed: () => setStatus("failed"),
  };
}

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
  const { toast } = useToast();
  const { state, load, setLoading, setFailed } = useDevicesState();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
      await load();
    } catch (err) {
      logger.error("AccountDevicesSection", "session action failed:", err);
      toast.error(
        resolveApiErrorMessage(err, t, "settings.account.devices.failed"),
      );
      setFailed();
    } finally {
      setBusy(false);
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
                setLoading();
                void load();
              }}
            />
          }
        />
      ) : (
        <AnimatePresence initial={false}>
          {state.items.map((item) => {
            const since = formatDay(item.signedInAt, locale);
            return (
              <motion.div
                key={item.id}
                initial={{ height: 0, opacity: 0, y: 12 }}
                animate={{ height: "auto", opacity: 1, y: 0 }}
                exit={{ height: 0, opacity: 0, y: -12 }}
                transition={{ duration: 0.28, ease: ROLL_EASE }}
                className="overflow-hidden"
              >
                <TileRow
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
              </motion.div>
            );
          })}
        </AnimatePresence>
      )}
    </SettingSection>
  );
}

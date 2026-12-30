import { sessionBusAddress } from "./address.js";
import { closeMprisConnection } from "./connection-cleanup.js";
import type { MprisConnectionOptions } from "./connection-types.js";
import { MPRIS_PATH } from "./constants.js";
import { createPlayerInterface } from "./player-interface.js";
import { createRootInterface } from "./root-interface.js";
import type { MprisBusLike, MprisDbusModule } from "./types.js";

export interface MprisConnectedResources {
  bus: MprisBusLike;
  serviceName: string;
  errorListener: (...args: unknown[]) => void;
  dbus: MprisDbusModule;
}

export async function openMprisConnection(
  options: MprisConnectionOptions,
  disposed: () => boolean,
): Promise<MprisConnectedResources | null> {
  let bus: MprisBusLike | null = null;
  let serviceName: string | null = null;
  let errorListener: ((...args: unknown[]) => void) | null = null;
  try {
    const dbus = await options.loadDbus();
    if (disposed()) return null;
    bus = dbus.sessionBus({ busAddress: sessionBusAddress() });
    errorListener = (...args: unknown[]) => {
      if (!disposed()) options.logger.warn("[mpris]", "D-Bus error:", args[0]);
    };
    bus.on?.("error", errorListener);
    const baseName = `org.mpris.MediaPlayer2.${options.desktopEntry}`;
    const flags = dbus.NameFlag?.DO_NOT_QUEUE ?? 4;
    const primaryOwner = dbus.RequestNameReply?.PRIMARY_OWNER ?? 1;
    const alreadyOwner = dbus.RequestNameReply?.ALREADY_OWNER ?? 4;
    let reply = await bus.requestName(baseName, flags);
    if (reply === primaryOwner || reply === alreadyOwner) {
      serviceName = baseName;
    } else {
      const fallback = `${baseName}.instance${options.processId}`;
      reply = await bus.requestName(fallback, flags);
      if (reply !== primaryOwner && reply !== alreadyOwner) {
        throw new Error(`could not own ${baseName} or ${fallback}`);
      }
      serviceName = fallback;
    }
    if (disposed()) {
      closeMprisConnection(bus, serviceName, errorListener, options.logger);
      return null;
    }
    const root = createRootInterface(dbus, options.service);
    const player = createPlayerInterface(dbus, options.service);
    const emitChanged = (changed: Record<string, unknown>) => {
      dbus.interface.Interface.emitPropertiesChanged(player, changed, []);
    };
    const emitSeeked = (positionUs: number) => {
      player.Seeked(positionUs);
    };
    bus.export(MPRIS_PATH, root);
    bus.export(MPRIS_PATH, player);
    if (disposed()) {
      closeMprisConnection(bus, serviceName, errorListener, options.logger);
      return null;
    }
    options.service.attachTransport(dbus, emitChanged, emitSeeked);
    return { bus, serviceName, errorListener, dbus };
  } catch (err) {
    if (bus) {
      closeMprisConnection(bus, serviceName, errorListener, options.logger);
    }
    if (!disposed()) {
      options.logger.warn("[mpris]", "D-Bus service unavailable:", err);
    }
    return null;
  }
}

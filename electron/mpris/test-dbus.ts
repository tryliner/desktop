import { EventEmitter } from "node:events";
import { vi } from "vitest";
import * as dbus from "dbus-next";
import type {
  MprisBusLike,
  MprisDbusInterfaceInstance,
  MprisDbusModule,
} from "./types.js";

export interface FakeInterface {
  $name: string;
  $emitter: EventEmitter;
  [key: string]: unknown;
}

function isFakeInterface(
  value: MprisDbusInterfaceInstance,
): value is FakeInterface {
  if (typeof value !== "object" || value === null) return false;
  return (
    typeof Reflect.get(value, "$name") === "string" &&
    Reflect.get(value, "$emitter") instanceof EventEmitter
  );
}

export class FakeBus extends EventEmitter implements MprisBusLike {
  public readonly exported = new Map<string, Map<string, FakeInterface>>();
  public readonly requestName = vi.fn(
    async (_name: string, _flags?: number) =>
      dbus.RequestNameReply.PRIMARY_OWNER,
  );
  public readonly releaseName = vi.fn(async (_name: string) => 1);
  public readonly unexport = vi.fn(
    (path: string, iface?: MprisDbusInterfaceInstance) => {
      const interfaces = this.exported.get(path);
      if (!interfaces) return;
      if (iface) {
        for (const [name, existing] of interfaces) {
          if (existing === iface) {
            interfaces.delete(name);
            break;
          }
        }
        if (interfaces.size === 0) this.exported.delete(path);
      } else {
        this.exported.delete(path);
      }
    },
  );
  public readonly disconnect = vi.fn();

  public export(path: string, iface: MprisDbusInterfaceInstance): void {
    if (!isFakeInterface(iface)) throw new Error("unexpected interface");
    const interfaces = this.exported.get(path) ?? new Map();
    interfaces.set(iface.$name, iface);
    this.exported.set(path, interfaces);
  }
}

export function dbusModuleFor(
  bus: FakeBus,
  sessionBus: (options?: { busAddress?: string }) => MprisBusLike = () => bus,
): MprisDbusModule {
  return {
    sessionBus,
    NameFlag: dbus.NameFlag,
    RequestNameReply: dbus.RequestNameReply,
    Variant: dbus.Variant,
    interface: dbus.interface,
  };
}

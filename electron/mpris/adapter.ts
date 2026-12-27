import type { MprisDbusModule } from "./types.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function property(value: object, key: string): unknown {
  return Reflect.get(value, key);
}

function hasFunction(value: object, key: string): boolean {
  return typeof property(value, key) === "function";
}

export function isDbusModule(value: unknown): value is MprisDbusModule {
  if (!isRecord(value)) return false;
  if (!hasFunction(value, "sessionBus") || !hasFunction(value, "Variant")) {
    return false;
  }
  const ifaceModule = value.interface;
  if (!isRecord(ifaceModule)) return false;
  const iface = ifaceModule.Interface;
  if (
    typeof iface !== "function" ||
    !hasFunction(iface, "configureMembers") ||
    !hasFunction(iface, "emitPropertiesChanged")
  ) {
    return false;
  }
  return "ACCESS_READ" in ifaceModule && "ACCESS_READWRITE" in ifaceModule;
}

export async function defaultLoadDbus(): Promise<MprisDbusModule> {
  const imported: unknown = await import("dbus-next");
  if (isDbusModule(imported)) return imported;
  if (isRecord(imported) && isDbusModule(imported.default)) {
    return imported.default;
  }
  throw new Error("dbus-next module shape is not supported");
}

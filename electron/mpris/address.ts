import { existsSync } from "node:fs";

export function preferNetSocketAddress(address: string): string {
  return address
    .split(";")
    .map((entry) => {
      const separator = entry.indexOf(":");
      if (separator === -1) return entry;
      if (entry.slice(0, separator).toLowerCase() !== "unix") return entry;
      const params = entry
        .slice(separator + 1)
        .split(",")
        .map((param) => {
          const eq = param.indexOf("=");
          if (eq === -1) return param;
          const key = param.slice(0, eq);
          const value = param.slice(eq + 1);
          if (key === "path") return `socket=${value}`;
          if (key === "abstract") return `socket=\u0000${value}`;
          return param;
        });
      return `unix:${params.join(",")}`;
    })
    .join(";");
}

export function sessionBusAddress(): string | undefined {
  const configured = process.env.DBUS_SESSION_BUS_ADDRESS;
  if (configured) return preferNetSocketAddress(configured);
  const candidates = [
    process.env.XDG_RUNTIME_DIR ? `${process.env.XDG_RUNTIME_DIR}/bus` : null,
    typeof process.getuid === "function"
      ? `/run/user/${process.getuid()}/bus`
      : null,
  ];
  const socketPath = candidates.find((path) => path && existsSync(path));
  return socketPath ? `unix:socket=${socketPath}` : undefined;
}

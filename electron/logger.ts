const BADGES = {
  info: "\x1b[44;37m",
  warn: "\x1b[43;30m",
  error: "\x1b[41;37m",
} as const;

function badge(level: keyof typeof BADGES, scope: string, message: string) {
  return `${BADGES[level]} ${scope} \x1b[0m ${message}`;
}

export const logger = {
  info: (scope: string, message: string, ...args: unknown[]): void =>
    console.log(badge("info", scope, message), ...args),
  warn: (scope: string, message: string, ...args: unknown[]): void =>
    console.warn(badge("warn", scope, message), ...args),
  error: (scope: string, message: string, ...args: unknown[]): void =>
    console.error(badge("error", scope, message), ...args),
};

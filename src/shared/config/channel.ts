export const LINER_CHANNEL =
  typeof __LINER_CHANNEL__ === "string" ? __LINER_CHANNEL__ : "production";

export const IS_BETA_MODE =
  LINER_CHANNEL === "beta" ||
  import.meta.env.VITE_BETA_MODE === "1" ||
  import.meta.env.VITE_BETA_MODE === "true";

/**
 * When beta mode is enforced, any stored session that was not created inside
 * beta mode (e.g. a carried-over production session) must be cleared on startup
 * so the user signs in fresh through the beta access flow.
 */
export function shouldResetSessionForBeta(
  storedChannel: string | null,
  isBeta = IS_BETA_MODE,
): boolean {
  return isBeta && storedChannel !== "beta";
}

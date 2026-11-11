import type { ProfileModule, ProfileView } from "../model/modules";

const STATES = new Set(["ready", "empty", "unavailable"]);

function isPlaced(module: Partial<ProfileModule>): module is ProfileModule {
  return (
    typeof module.x === "number" &&
    typeof module.y === "number" &&
    typeof module.w === "number" &&
    typeof module.h === "number" &&
    typeof module.state === "string" &&
    STATES.has(module.state)
  );
}

export function normalizeView(view: ProfileView): ProfileView {
  const user: Partial<ProfileView["user"]> = view.user;
  const modules: Partial<ProfileModule>[] = Array.isArray(view.modules)
    ? view.modules
    : [];
  return {
    ...view,
    user: {
      ...view.user,
      bio: user.bio ?? null,
      nameFont: user.nameFont ?? null,
      telegramHandle: user.telegramHandle ?? null,
      discord: user.discord ?? null,
      badges: Array.isArray(user.badges) ? user.badges : [],
    },
    modules: modules.filter(isPlaced),
  };
}

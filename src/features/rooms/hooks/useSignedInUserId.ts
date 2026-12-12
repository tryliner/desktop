import { useSyncExternalStore } from "react";
import {
  getAuthSession,
  subscribeAuthSession,
} from "@/shared/api/auth-session";

const userIdOf = () => getAuthSession()?.user.id ?? null;

export function useSignedInUserId(): string | null {
  return useSyncExternalStore(subscribeAuthSession, userIdOf, () => null);
}

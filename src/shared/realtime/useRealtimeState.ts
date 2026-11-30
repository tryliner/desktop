import { useSyncExternalStore } from "react";
import { realtimeClient } from "./realtime";
import type { RealtimeState } from "./realtimeClient";

/** Whether this desktop's socket is signed in (which is what makes the user online). */
export function useRealtimeState(): RealtimeState {
  return useSyncExternalStore(
    (onChange) => realtimeClient.onState(onChange),
    () => realtimeClient.state,
    () => "idle",
  );
}

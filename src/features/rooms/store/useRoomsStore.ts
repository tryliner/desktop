import { realtimeClient } from "@/shared/realtime";
import { createRoomsStore } from "./roomsStore";

export const useRoomsStore = createRoomsStore(realtimeClient);

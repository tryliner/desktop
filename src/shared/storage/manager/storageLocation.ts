export interface StorageLocation {
  custom: boolean;
  dir: string;
  unavailable: boolean;
  result: { ok: boolean; to: string | null } | null;
}

export type LocationPlanStatus =
  "ok" | "same" | "nested" | "unwritable" | "no-space" | "cancelled";

export interface LocationPlan {
  status: LocationPlanStatus;
  target: string | null;
  bytes: number;
  freeBytes: number | null;
  existing: boolean;
}

const CANCELLED_PLAN: LocationPlan = {
  status: "cancelled",
  target: null,
  bytes: 0,
  freeBytes: null,
  existing: false,
};

const electronBridge = () =>
  typeof window !== "undefined" ? window.linerElectron : null;

export async function getStorageLocation(): Promise<StorageLocation> {
  const bridge = electronBridge();
  const fallback: StorageLocation = {
    custom: false,
    dir: "",
    unavailable: false,
    result: null,
  };
  if (!bridge?.getStorageLocation) return fallback;
  return bridge.getStorageLocation().catch(() => fallback);
}

export async function pickStorageLocation(): Promise<LocationPlan> {
  const bridge = electronBridge();
  if (!bridge?.pickStorageLocation) return CANCELLED_PLAN;
  return (await bridge
    .pickStorageLocation()
    .catch(() => CANCELLED_PLAN)) as LocationPlan;
}

export async function planStorageReset(): Promise<LocationPlan> {
  const bridge = electronBridge();
  if (!bridge?.planStorageReset) return CANCELLED_PLAN;
  return (await bridge
    .planStorageReset()
    .catch(() => CANCELLED_PLAN)) as LocationPlan;
}

export async function applyStorageLocation(
  target: string | null,
): Promise<string> {
  const bridge = electronBridge();
  if (!bridge?.applyStorageLocation) return "cancelled";
  return bridge.applyStorageLocation(target).catch(() => "cancelled");
}

export async function openDownloadsFolder(): Promise<boolean> {
  if (
    typeof window !== "undefined" &&
    window.linerElectron?.savedTracksOpenFolder
  ) {
    return window.linerElectron.savedTracksOpenFolder();
  }
  return false;
}

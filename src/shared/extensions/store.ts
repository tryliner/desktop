import { create } from "zustand";
import catalog from "./catalog.json";

interface ExtensionState {
  enabled: string[];
  ready: boolean;
}

export const useExtensions = create<ExtensionState>(() => ({
  enabled: catalog.map(({ id }) => id),
  ready: false,
}));

export function isExtensionEnabled(id: string) {
  return useExtensions.getState().enabled.includes(id);
}

export function useExtensionEnabled(id: string) {
  return useExtensions((state) => state.enabled.includes(id));
}

export async function initializeExtensions() {
  try {
    const status = await window.linerElectron?.getExtensionStatus?.();
    if (status?.enabledFeatures)
      useExtensions.setState({ enabled: status.enabledFeatures });
  } finally {
    useExtensions.setState({ ready: true });
  }
}

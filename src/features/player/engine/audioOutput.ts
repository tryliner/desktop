export const SYSTEM_DEFAULT_DEVICE_ID = "default";

export interface AudioOutputDevice {
  deviceId: string;
  groupId: string;
  label: string;
  /** true when this concrete device is currently the OS default output */
  isSystemDefault: boolean;
}

export interface AudioOutputSnapshot {
  /** cleaned name of the current OS default output, if Chromium exposed it */
  defaultDeviceLabel: string | null;
  /** stable fingerprint of the active OS default output for change detection */
  defaultFingerprint: string | null;
  /** concrete selectable output devices (excluding "default" and "communications") */
  devices: AudioOutputDevice[];
}

interface SinkCapable {
  setSinkId?: (sinkId: string) => Promise<void>;
}

const DEFAULT_PREFIX_RE =
  /^(?:default|по умолчанию|standard|par défaut|predeterminado|predefinito|padrão|domyślne|varsayılan|за замовчуванням)\s*[-–—:]\s*/iu;

export function stripDefaultPrefix(label: string): string {
  return label.replace(DEFAULT_PREFIX_RE, "").trim();
}

function normalizeLabel(label: string): string {
  return stripDefaultPrefix(label).toLowerCase().replace(/\s+/g, " ").trim();
}

export function buildAudioOutputSnapshot(
  rawDevices: readonly MediaDeviceInfo[],
): AudioOutputSnapshot {
  const outputs = rawDevices.filter((d) => d.kind === "audiooutput");
  const defaultEntry = outputs.find(
    (d) => d.deviceId === SYSTEM_DEFAULT_DEVICE_ID || d.deviceId === "",
  );

  const defaultDeviceLabel = defaultEntry?.label
    ? stripDefaultPrefix(defaultEntry.label) || null
    : null;
  const defaultGroupId = defaultEntry?.groupId || "";
  const defaultNormLabel = defaultDeviceLabel
    ? normalizeLabel(defaultDeviceLabel)
    : "";

  const seen = new Set<string>();
  const devices: AudioOutputDevice[] = [];
  let unnamedIndex = 0;

  for (const device of outputs) {
    if (
      !device.deviceId ||
      device.deviceId === SYSTEM_DEFAULT_DEVICE_ID ||
      device.deviceId === "communications"
    ) {
      continue;
    }
    if (seen.has(device.deviceId)) continue;
    seen.add(device.deviceId);

    const rawLabel = device.label?.trim() ?? "";
    const label = rawLabel || `Audio output ${++unnamedIndex}`;
    const matchesGroup = Boolean(
      defaultGroupId && device.groupId === defaultGroupId,
    );
    const matchesLabel = Boolean(
      defaultNormLabel &&
      rawLabel &&
      normalizeLabel(rawLabel) === defaultNormLabel,
    );

    devices.push({
      deviceId: device.deviceId,
      groupId: device.groupId ?? "",
      label,
      isSystemDefault: matchesGroup || matchesLabel,
    });
  }

  let defaultFingerprint: string | null = null;
  if (defaultEntry) {
    const concreteDefault = devices.find((d) => d.isSystemDefault);
    defaultFingerprint = [
      concreteDefault?.deviceId ?? "",
      defaultGroupId,
      defaultNormLabel,
    ].join("|");
  } else if (devices.length > 0) {
    const first = devices[0]!;
    defaultFingerprint = `${first.deviceId}|${first.groupId}|${normalizeLabel(first.label)}`;
  }

  return {
    defaultDeviceLabel,
    defaultFingerprint,
    devices,
  };
}

export async function listAudioOutputDevices(): Promise<AudioOutputSnapshot> {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.enumerateDevices !== "function"
  ) {
    return {
      defaultDeviceLabel: null,
      defaultFingerprint: null,
      devices: [],
    };
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return buildAudioOutputSnapshot(devices);
  } catch {
    return {
      defaultDeviceLabel: null,
      defaultFingerprint: null,
      devices: [],
    };
  }
}

export function supportsAudioOutputSelection(): boolean {
  if (typeof HTMLMediaElement === "undefined") return false;
  return (
    typeof (HTMLMediaElement.prototype as unknown as SinkCapable).setSinkId ===
    "function"
  );
}

export interface ApplySinkResult {
  appliedDeviceId: string;
  fellBackToDefault: boolean;
}

/**
 * Applies an output device to both the HTMLAudioElement and (if attached) the Web Audio
 * AudioContext. Chromium routes audio through AudioContext.destination once
 * createMediaElementSource is attached, so both targets must be updated together.
 */
export async function applyAudioSink(
  audio: HTMLAudioElement | null,
  context: AudioContext | null,
  deviceId: string,
): Promise<ApplySinkResult> {
  const normalized =
    !deviceId || deviceId === SYSTEM_DEFAULT_DEVICE_ID
      ? SYSTEM_DEFAULT_DEVICE_ID
      : deviceId;
  const sinkId = normalized === SYSTEM_DEFAULT_DEVICE_ID ? "" : normalized;

  const setTarget = async (targetSinkId: string) => {
    const tasks: Promise<void>[] = [];
    const audioEl = audio as unknown as SinkCapable | null;
    if (audioEl && typeof audioEl.setSinkId === "function") {
      tasks.push(audioEl.setSinkId(targetSinkId));
    }
    const audioCtx = context as unknown as SinkCapable | null;
    if (audioCtx && typeof audioCtx.setSinkId === "function") {
      tasks.push(audioCtx.setSinkId(targetSinkId));
    }
    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  };

  try {
    await setTarget(sinkId);
    return { appliedDeviceId: normalized, fellBackToDefault: false };
  } catch {
    if (sinkId !== "") {
      try {
        await setTarget("");
      } catch {
        // ignore fallback failure in restricted environments
      }
      return {
        appliedDeviceId: SYSTEM_DEFAULT_DEVICE_ID,
        fellBackToDefault: true,
      };
    }
    return {
      appliedDeviceId: SYSTEM_DEFAULT_DEVICE_ID,
      fellBackToDefault: false,
    };
  }
}

/**
 * Decides whether a devicechange event represents a meaningful output switch or unplug
 * for the currently selected device, ignoring unrelated input/video device changes.
 */
export function evaluateOutputChange(
  previous: AudioOutputSnapshot | null,
  next: AudioOutputSnapshot,
  selectedDeviceId: string,
): { shouldPause: boolean; fallbackToDefault: boolean } {
  if (!previous) {
    return { shouldPause: false, fallbackToDefault: false };
  }

  const normalized =
    !selectedDeviceId || selectedDeviceId === SYSTEM_DEFAULT_DEVICE_ID
      ? SYSTEM_DEFAULT_DEVICE_ID
      : selectedDeviceId;

  if (normalized !== SYSTEM_DEFAULT_DEVICE_ID) {
    const stillPresent = next.devices.some((d) => d.deviceId === normalized);
    if (!stillPresent) {
      return { shouldPause: true, fallbackToDefault: true };
    }
    return { shouldPause: false, fallbackToDefault: false };
  }

  // On "default": pause only if the system default output actually changed
  const defaultChanged =
    previous.defaultFingerprint !== null &&
    previous.defaultFingerprint !== next.defaultFingerprint;

  return { shouldPause: defaultChanged, fallbackToDefault: false };
}

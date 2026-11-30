import { describe, expect, it, vi } from "vitest";
import {
  applyAudioSink,
  buildAudioOutputSnapshot,
  evaluateOutputChange,
  stripDefaultPrefix,
  SYSTEM_DEFAULT_DEVICE_ID,
} from "./audioOutput";

function fakeDevice(
  kind: MediaDeviceKind,
  deviceId: string,
  label: string,
  groupId = "",
): MediaDeviceInfo {
  return {
    kind,
    deviceId,
    label,
    groupId,
    toJSON: () => ({ kind, deviceId, label, groupId }),
  };
}

describe("audioOutput", () => {
  it("strips localized default prefixes from labels", () => {
    expect(stripDefaultPrefix("Default - Headphones (USB)")).toBe(
      "Headphones (USB)",
    );
    expect(stripDefaultPrefix("По умолчанию — Динамики")).toBe("Динамики");
  });

  it("filters out inputs, communications, and marks the system default output", () => {
    const snapshot = buildAudioOutputSnapshot([
      fakeDevice("audioinput", "mic-1", "USB Mic", "g-mic"),
      fakeDevice("videoinput", "cam-1", "Webcam", "g-cam"),
      fakeDevice(
        "audiooutput",
        "default",
        "Default - AirPods Pro",
        "g-airpods",
      ),
      fakeDevice(
        "audiooutput",
        "communications",
        "Communications - AirPods Pro",
        "g-airpods",
      ),
      fakeDevice("audiooutput", "dev-1", "AirPods Pro", "g-airpods"),
      fakeDevice("audiooutput", "dev-2", "Speakers (Realtek)", "g-realtek"),
    ]);

    expect(snapshot.defaultDeviceLabel).toBe("AirPods Pro");
    expect(snapshot.devices).toHaveLength(2);
    expect(snapshot.devices[0]).toMatchObject({
      deviceId: "dev-1",
      label: "AirPods Pro",
      isSystemDefault: true,
    });
    expect(snapshot.devices[1]).toMatchObject({
      deviceId: "dev-2",
      label: "Speakers (Realtek)",
      isSystemDefault: false,
    });
  });

  it("ignores unrelated input/video device changes when on system default", () => {
    const before = buildAudioOutputSnapshot([
      fakeDevice("audiooutput", "default", "Default - Speakers", "g-spk"),
      fakeDevice("audiooutput", "dev-spk", "Speakers", "g-spk"),
    ]);
    const afterMicPlugged = buildAudioOutputSnapshot([
      fakeDevice("audioinput", "mic-new", "New Mic", "g-mic"),
      fakeDevice("audiooutput", "default", "Default - Speakers", "g-spk"),
      fakeDevice("audiooutput", "dev-spk", "Speakers", "g-spk"),
    ]);

    expect(
      evaluateOutputChange(before, afterMicPlugged, SYSTEM_DEFAULT_DEVICE_ID),
    ).toEqual({
      shouldPause: false,
      fallbackToDefault: false,
    });
  });

  it("pauses when the system default output switches while on default", () => {
    const before = buildAudioOutputSnapshot([
      fakeDevice("audiooutput", "default", "Default - Headphones", "g-hp"),
      fakeDevice("audiooutput", "dev-hp", "Headphones", "g-hp"),
      fakeDevice("audiooutput", "dev-spk", "Speakers", "g-spk"),
    ]);
    const afterUnplug = buildAudioOutputSnapshot([
      fakeDevice("audiooutput", "default", "Default - Speakers", "g-spk"),
      fakeDevice("audiooutput", "dev-spk", "Speakers", "g-spk"),
    ]);

    expect(
      evaluateOutputChange(before, afterUnplug, SYSTEM_DEFAULT_DEVICE_ID),
    ).toEqual({
      shouldPause: true,
      fallbackToDefault: false,
    });
  });

  it("falls back to default and pauses when an explicitly selected device is unplugged", () => {
    const before = buildAudioOutputSnapshot([
      fakeDevice("audiooutput", "default", "Default - Speakers", "g-spk"),
      fakeDevice("audiooutput", "dev-hp", "Headphones", "g-hp"),
      fakeDevice("audiooutput", "dev-spk", "Speakers", "g-spk"),
    ]);
    const afterUnplug = buildAudioOutputSnapshot([
      fakeDevice("audiooutput", "default", "Default - Speakers", "g-spk"),
      fakeDevice("audiooutput", "dev-spk", "Speakers", "g-spk"),
    ]);

    expect(evaluateOutputChange(before, afterUnplug, "dev-hp")).toEqual({
      shouldPause: true,
      fallbackToDefault: true,
    });
    expect(evaluateOutputChange(before, afterUnplug, "dev-spk")).toEqual({
      shouldPause: false,
      fallbackToDefault: false,
    });
  });

  it("applies sinkId to both HTMLAudioElement and AudioContext and falls back on error", async () => {
    const audioSetSinkId = vi.fn().mockResolvedValue(undefined);
    const ctxSetSinkId = vi.fn().mockResolvedValue(undefined);
    const fakeAudio = {
      setSinkId: audioSetSinkId,
    } as unknown as HTMLAudioElement;
    const fakeCtx = { setSinkId: ctxSetSinkId } as unknown as AudioContext;

    const ok = await applyAudioSink(fakeAudio, fakeCtx, "dev-2");
    expect(ok).toEqual({ appliedDeviceId: "dev-2", fellBackToDefault: false });
    expect(audioSetSinkId).toHaveBeenCalledWith("dev-2");
    expect(ctxSetSinkId).toHaveBeenCalledWith("dev-2");

    audioSetSinkId.mockRejectedValueOnce(new Error("NotFoundError"));
    const fallback = await applyAudioSink(fakeAudio, fakeCtx, "gone-dev");
    expect(fallback).toEqual({
      appliedDeviceId: SYSTEM_DEFAULT_DEVICE_ID,
      fellBackToDefault: true,
    });
    expect(audioSetSinkId).toHaveBeenLastCalledWith("");
    expect(ctxSetSinkId).toHaveBeenLastCalledWith("");
  });
});

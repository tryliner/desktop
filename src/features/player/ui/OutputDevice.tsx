import { Monitor, Smartphone } from "@solar-icons/react";
import { useTranslation } from "@/languages";
import { usePlaybackLink } from "@/shared/playback/link";
import { outputOf } from "@/shared/playback/link/devices";
import type { PlaybackDevice } from "@/shared/realtime/protocol";

export function DeviceIcon({
  kind = "desktop",
  size,
  weight = "Outline",
  className,
}: {
  kind?: PlaybackDevice["kind"];
  size: number;
  weight?: "Outline" | "Bold";
  className?: string;
}) {
  const Icon = kind === "desktop" ? Monitor : Smartphone;
  return <Icon size={size} weight={weight} className={className} />;
}

/** what to call a device: this computer, the name it gave itself, or just its kind */
export function useDeviceName(): (device: PlaybackDevice) => string {
  const { t } = useTranslation();
  const { self } = usePlaybackLink();
  return ({ deviceId, name, kind }) =>
    deviceId === self
      ? t("player.output.this_computer")
      : name?.trim() || t(`player.output.${kind}`);
}

export interface RemoteOutput {
  kind: PlaybackDevice["kind"];
  name: string;
  text: string;
}

/** the other device the sound is on, with its "Playing on Pixel 8"; null while it is here */
export function useRemoteOutput(): RemoteOutput | null {
  const { t } = useTranslation();
  const nameOf = useDeviceName();
  const view = usePlaybackLink();
  const output = view.role === "remote" ? outputOf(view) : undefined;
  if (!output) return null;
  const name = nameOf(output);
  return { kind: output.kind, name, text: t("player.output.on", { name }) };
}

// takes what to show as props: a label on its way out has to keep the words it had
export function OutputLabel({
  kind,
  text,
  size,
}: {
  kind: RemoteOutput["kind"];
  text: string;
  size: number;
}) {
  return (
    <span className="flex min-w-0 items-center gap-[6px]">
      <DeviceIcon kind={kind} size={size} className="shrink-0" />
      <span className="truncate">{text}</span>
    </span>
  );
}

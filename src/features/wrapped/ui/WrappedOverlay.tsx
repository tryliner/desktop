import { useEffect, useRef } from "react";
import { mountWrapped } from "@liner/wrapped";
import AnalyzeWorker from "@liner/wrapped/worker?worker&inline";
import { createWrappedTrackLoader } from "@/features/wrapped/hooks/loadWrappedTrack";
import { useWrappedStore } from "@/features/wrapped/store/wrappedStore";
import { useTranslation } from "@/languages";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { usePlaybackLink } from "@/shared/playback/link";
import { usePlayerStore } from "@/shared/playback/store/playerStore";

export default function WrappedOverlay() {
  const report = useWrappedStore((state) => state.report);
  const close = useWrappedStore((state) => state.close);
  const { locale } = useTranslation();
  const host = useRef<HTMLDivElement>(null);
  const remote = usePlaybackLink().role === "remote";
  const remoteRef = useRef(remote);
  remoteRef.current = remote;

  useEffect(() => {
    if (!report || !host.current) return;
    const { status } = usePlayerStore.getState();
    const resume =
      !remoteRef.current && (status === "playing" || status === "loading");
    if (resume) playerEngine.pause();
    const stop = mountWrapped(host.current, {
      report,
      lang: locale,
      loadTrack: createWrappedTrackLoader(report),
      onClose: close,
      createWorker: () => new AnalyzeWorker(),
    });
    const glass = document.createElement("style");
    glass.textContent =
      ".root.card{background:transparent}.root.card #ambient{display:none}";
    host.current.shadowRoot?.append(glass);
    return () => {
      glass.remove();
      stop();
      if (resume) playerEngine.resume();
    };
  }, [report, close, locale]);

  if (!report) return null;
  return (
    <div className="absolute inset-0 z-[75] overflow-hidden rounded-[inherit] bg-black/40">
      <div ref={host} className="absolute inset-0" />
      <div data-window-drag className="absolute inset-x-[25%] top-0 h-[14px]" />
    </div>
  );
}

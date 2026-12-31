import { useEffect, useRef } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { mountWrapped } from "@liner/wrapped";
import AnalyzeWorker from "@liner/wrapped/worker?worker&inline";
import { createWrappedTrackLoader } from "@/features/wrapped/hooks/loadWrappedTrack";
import { useWrappedStore } from "@/features/wrapped/store/wrappedStore";
import { useTranslation } from "@/languages";
import type { WrappedReport } from "@/shared/api";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { usePlaybackLink } from "@/shared/playback/link";
import { usePlayerStore } from "@/shared/playback/store/playerStore";

const EASE = [0.22, 1, 0.36, 1] as const;

const VEIL = {
  shown: { opacity: 1, transition: { duration: 0.3, ease: EASE } },
  hidden: { opacity: 0, transition: { duration: 0.22, ease: EASE } },
};

const STORY = {
  shown: { scale: 1, transition: { duration: 0.42, ease: EASE } },
  hidden: { scale: 0.94, transition: { duration: 0.22, ease: EASE } },
};

export default function WrappedOverlay() {
  const report = useWrappedStore((state) => state.report);
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {report && <WrappedStory key="wrapped" report={report} />}
      </AnimatePresence>
    </MotionConfig>
  );
}

// stays mounted until it has faded out, so the story and its music go only then
function WrappedStory({ report }: { report: WrappedReport }) {
  const close = useWrappedStore((state) => state.close);
  const { locale } = useTranslation();
  const host = useRef<HTMLDivElement>(null);
  const remote = usePlaybackLink().role === "remote";
  const remoteRef = useRef(remote);
  remoteRef.current = remote;

  useEffect(() => {
    if (!host.current) return;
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

  return (
    <motion.div
      className="absolute inset-0 z-[75] overflow-hidden rounded-[inherit] bg-black/40"
      variants={VEIL}
      initial="hidden"
      animate="shown"
      exit="hidden"
    >
      <motion.div ref={host} className="absolute inset-0" variants={STORY} />
      <div data-window-drag className="absolute inset-x-[25%] top-0 h-[14px]" />
    </motion.div>
  );
}

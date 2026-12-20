import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Lyric } from "@braccato/parsers";
import { I18nProvider } from "@/languages";
import { useLyricsStore } from "@/features/lyrics";
import { playerEngine } from "../engine/playerEngine";
import { usePlayerStore } from "../store/playerStore";
import type { TimingPreview } from "../hooks/useLyricCalibration";
import { LyricsCalibration } from "./LyricsCalibration";

vi.mock("../engine/playerEngine", () => ({ playerEngine: { seek: vi.fn() } }));

const source: Lyric[] = [
  { words: "First line", startTimeMs: 4000, durationMs: 2000 },
  { words: "Second line", startTimeMs: 9000, durationMs: 2000 },
];

function Fixture({
  trackId,
  lines = source,
}: {
  trackId: string;
  lines?: Lyric[];
}) {
  const [preview, setPreview] = useState<TimingPreview | null>(null);
  return (
    <I18nProvider>
      <LyricsCalibration
        trackId={trackId}
        source={lines}
        preview={preview}
        onPreview={setPreview}
      />
    </I18nProvider>
  );
}

describe("Lyric timing calibration", () => {
  let host: HTMLDivElement;
  let audio: HTMLAudioElement;
  let root: Root;
  function click(text: string) {
    const button = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === text || b.getAttribute("aria-label") === text,
    );
    expect(button).toBeDefined();
    act(() => button!.click());
  }

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    localStorage.clear();
    host = document.createElement("div");
    audio = document.createElement("audio");
    audio.id = "liner-audio";
    Object.defineProperty(audio, "paused", { value: false });
    document.body.append(host, audio);
    root = createRoot(host);
    usePlayerStore.setState({
      currentTrack: {
        id: "song",
        title: "",
        artists: "",
        coverUrl: "",
        durationMs: 20000,
        playCount: 0,
      },
      status: "playing",
    });
    useLyricsStore.setState({ trackOffsets: {}, offsetMs: 0 });
    useLyricsStore.getState().setLyricsState({
      currentLyricsTrackId: "song",
      baseBraccatoLyrics: source,
    });
    act(() => root.render(<Fixture trackId="song" />));
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    audio.remove();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("previews from original timestamps, replays with a lead-in, and saves only on confirmation", () => {
    act(() => useLyricsStore.getState().setOffset(250));
    click("Calibrate lyric timing");
    audio.currentTime = 4.8;
    click("Mark line start");
    expect(host.querySelector('[role="status"]')?.textContent).toContain(
      "800 ms",
    );
    expect(useLyricsStore.getState().trackOffsets.song).toBe(250);
    click("Replay line");
    expect(playerEngine.seek).toHaveBeenCalledWith(2800, true);
    click("Cancel");
    expect(useLyricsStore.getState().trackOffsets.song).toBe(250);
    audio.currentTime = 0;
    click("Calibrate lyric timing");
    audio.currentTime = 3.6;
    click("Mark line start");
    click("Save for this song");
    expect(useLyricsStore.getState().trackOffsets.song).toBe(-400);
    expect(useLyricsStore.getState().braccatoLyrics[0].startTimeMs).toBe(3600);
  });

  it("discards a pending mark if another track replaces the lyrics", () => {
    click("Calibrate lyric timing");
    audio.currentTime = 4.25;
    click("Mark line start");
    act(() => root.render(<Fixture trackId="next" lines={[...source]} />));
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(useLyricsStore.getState().trackOffsets).toEqual({});
  });
});

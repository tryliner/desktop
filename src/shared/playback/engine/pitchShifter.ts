import {
  EQ_BANDS,
  EQ_BAND_Q,
  FLAT_EQ,
  eqPreampDb,
  isEqActive,
} from "./equalizer";
import { logger } from "@/shared/utils/logger";
import { bestEffort } from "@/shared/lib/bestEffort";

import {
  HannPitchShifter,
  createReverbImpulseResponse,
} from "./hannPitchShifter";
const GRAPH_VERSION = 2;
const BRANCH_TEARDOWN_MS = 200;
const IDLE_SUSPEND_MS = 400;
const REVERB_TAIL_SUSPEND_MS = 3000;

type BranchName = "pitch" | "reverb" | "eq";

interface AudioEffectsGraph {
  version: number;
  ctx: AudioContext;
  sourceNode: MediaElementAudioSourceNode;
  pitchDryGain: GainNode;
  pitchWetGain: GainNode;
  pitchStageOutput: GainNode;
  shifter: HannPitchShifter | null;
  masterDryGain: GainNode;
  masterOutputGain: GainNode;
  reverbSendGain: GainNode;
  convolver: ConvolverNode;
  reverbHighpass: BiquadFilterNode;
  reverbWetGain: GainNode;
  reverbConnected: boolean;
  eqPreamp: GainNode;
  eqFilters: BiquadFilterNode[];
  eqChainGain: GainNode;
  eqBypassGain: GainNode;
  eqConnected: boolean;
  teardowns: Record<BranchName, ReturnType<typeof setTimeout> | null>;
}

export interface AudioEffectsParams {
  pitchSemitones?: number;
  isPitchLinked?: boolean;
  isReverbEnabled?: boolean;
  reverbLevel?: number;
  isEqEnabled?: boolean;
  eqGains?: number[];
}

function cancelTeardown(graph: AudioEffectsGraph, branch: BranchName): void {
  const timer = graph.teardowns[branch];
  if (timer !== null) {
    clearTimeout(timer);
    graph.teardowns[branch] = null;
  }
}

function scheduleTeardown(
  graph: AudioEffectsGraph,
  branch: BranchName,
  teardown: () => void,
): void {
  if (graph.teardowns[branch] !== null) return;
  graph.teardowns[branch] = setTimeout(() => {
    graph.teardowns[branch] = null;
    bestEffort(() => teardown());
  }, BRANCH_TEARDOWN_MS);
}

function setPitchStage(
  graph: AudioEffectsGraph,
  active: boolean,
  semitones: number,
  now: number,
): void {
  if (active) {
    cancelTeardown(graph, "pitch");
    if (!graph.shifter) {
      const shifter = new HannPitchShifter(graph.ctx);
      graph.sourceNode.connect(graph.pitchWetGain);
      graph.pitchWetGain.connect(shifter.input);
      shifter.output.connect(graph.pitchStageOutput);
      graph.shifter = shifter;
    }
    graph.shifter.setPitchOffset(semitones);
    const at = Math.max(now, graph.shifter.startTime);
    graph.pitchDryGain.gain.setTargetAtTime(0, at, 0.015);
    graph.pitchWetGain.gain.setTargetAtTime(1.0, at, 0.015);
    return;
  }

  graph.pitchDryGain.gain.setTargetAtTime(1.0, now, 0.015);
  graph.pitchWetGain.gain.setTargetAtTime(0, now, 0.015);
  if (!graph.shifter) return;
  graph.shifter.setPitchOffset(0);
  scheduleTeardown(graph, "pitch", () => {
    const shifter = graph.shifter;
    if (!shifter) return;
    graph.shifter = null;
    shifter.dispose();
    graph.sourceNode.disconnect(graph.pitchWetGain);
    graph.pitchWetGain.disconnect();
  });
}

function setReverbStage(
  graph: AudioEffectsGraph,
  wet: number,
  now: number,
): void {
  if (wet > 0) {
    cancelTeardown(graph, "reverb");
    if (!graph.reverbConnected) {
      if (!graph.convolver.buffer) {
        graph.convolver.buffer = createReverbImpulseResponse(graph.ctx);
      }
      graph.reverbWetGain.gain.cancelScheduledValues(now);
      graph.reverbWetGain.gain.setValueAtTime(0, now);
      graph.pitchStageOutput.connect(graph.reverbSendGain);
      graph.reverbWetGain.connect(graph.masterOutputGain);
      graph.reverbConnected = true;
    }
    graph.reverbWetGain.gain.setTargetAtTime(wet, now, 0.02);
    return;
  }

  graph.reverbWetGain.gain.setTargetAtTime(0, now, 0.02);
  if (!graph.reverbConnected) return;
  scheduleTeardown(graph, "reverb", () => {
    if (!graph.reverbConnected) return;
    graph.reverbConnected = false;
    graph.pitchStageOutput.disconnect(graph.reverbSendGain);
    graph.reverbWetGain.disconnect(graph.masterOutputGain);
  });
}

function setEqStage(
  graph: AudioEffectsGraph,
  active: boolean,
  gains: number[],
  now: number,
): void {
  if (active) {
    cancelTeardown(graph, "eq");
    if (!graph.eqConnected) {
      graph.masterOutputGain.connect(graph.eqPreamp);
      graph.eqChainGain.connect(graph.ctx.destination);
      graph.eqConnected = true;
    }
  }

  graph.eqFilters.forEach((filter, i) => {
    filter.gain.setTargetAtTime(gains[i] ?? 0, now, 0.02);
  });
  graph.eqPreamp.gain.setTargetAtTime(
    Math.pow(10, eqPreampDb(gains) / 20),
    now,
    0.02,
  );
  graph.eqChainGain.gain.setTargetAtTime(active ? 1 : 0, now, 0.02);
  graph.eqBypassGain.gain.setTargetAtTime(active ? 0 : 1, now, 0.02);

  if (active || !graph.eqConnected) return;
  scheduleTeardown(graph, "eq", () => {
    if (!graph.eqConnected) return;
    graph.eqConnected = false;
    graph.masterOutputGain.disconnect(graph.eqPreamp);
    graph.eqChainGain.disconnect(graph.ctx.destination);
  });
}

interface StaleAudioEffectsGraph extends Partial<AudioEffectsGraph> {
  dryGain?: AudioNode;
  wetGain?: AudioNode;
  outputGain?: AudioNode;
}

interface LinerAudioWindow extends Window {
  webkitAudioContext?: typeof AudioContext;
  __liner_audio?: HTMLAudioElement;
  __liner_audio_context?: AudioContext;
  __liner_media_source_node?: MediaElementAudioSourceNode;
  __liner_pitch_graph?: AudioEffectsGraph | StaleAudioEffectsGraph;
}

interface LinerAudioElement extends HTMLAudioElement {
  __liner_source_node?: MediaElementAudioSourceNode;
  __liner_pitch_graph?: AudioEffectsGraph | StaleAudioEffectsGraph;
  __liner_effects_owner?: PitchShifterController;
  __liner_effects_listeners?: [string, EventListener][];
}

function disposeStaleGraph(graph: StaleAudioEffectsGraph): void {
  bestEffort(() => {
    for (const timer of Object.values(graph.teardowns ?? {})) {
      if (timer) clearTimeout(timer as ReturnType<typeof setTimeout>);
    }
    graph.shifter?.dispose?.();
    graph.shifter?.output?.disconnect();
    graph.sourceNode?.disconnect();
    graph.dryGain?.disconnect();
    graph.wetGain?.disconnect();
    graph.outputGain?.disconnect();
    graph.pitchDryGain?.disconnect();
    graph.pitchWetGain?.disconnect();
    graph.pitchStageOutput?.disconnect();
    graph.masterDryGain?.disconnect();
    graph.masterOutputGain?.disconnect();
    graph.reverbSendGain?.disconnect();
    graph.convolver?.disconnect();
    graph.reverbHighpass?.disconnect();
    graph.reverbWetGain?.disconnect();
    graph.eqPreamp?.disconnect();
    for (const filter of graph.eqFilters ?? []) filter.disconnect();
    graph.eqChainGain?.disconnect();
    graph.eqBypassGain?.disconnect();
  });
}

function buildGraph(
  ctx: AudioContext,
  sourceNode: MediaElementAudioSourceNode,
): AudioEffectsGraph {
  const pitchDryGain = ctx.createGain();
  const pitchWetGain = ctx.createGain();
  const pitchStageOutput = ctx.createGain();
  const masterDryGain = ctx.createGain();
  const masterOutputGain = ctx.createGain();

  pitchDryGain.gain.value = 1.0;
  pitchWetGain.gain.value = 0.0;
  masterDryGain.gain.value = 1.0;
  masterOutputGain.gain.value = 1.0;

  sourceNode.connect(pitchDryGain);
  pitchDryGain.connect(pitchStageOutput);
  pitchStageOutput.connect(masterDryGain);
  masterDryGain.connect(masterOutputGain);

  const reverbSendGain = ctx.createGain();
  reverbSendGain.gain.value = 1.0;

  const convolver = ctx.createConvolver();
  convolver.normalize = true;

  const reverbHighpass = ctx.createBiquadFilter();
  reverbHighpass.type = "highpass";
  reverbHighpass.frequency.value = 120;
  reverbHighpass.Q.value = 0.7;

  const reverbWetGain = ctx.createGain();
  reverbWetGain.gain.value = 0.0;

  reverbSendGain.connect(convolver);
  convolver.connect(reverbHighpass);
  reverbHighpass.connect(reverbWetGain);

  const eqPreamp = ctx.createGain();
  eqPreamp.gain.value = 1.0;
  const eqFilters = EQ_BANDS.map((frequency, i) => {
    const filter = ctx.createBiquadFilter();
    filter.type =
      i === 0
        ? "lowshelf"
        : i === EQ_BANDS.length - 1
          ? "highshelf"
          : "peaking";
    filter.frequency.value = frequency;
    filter.Q.value = EQ_BAND_Q;
    filter.gain.value = 0;
    return filter;
  });
  const eqChainGain = ctx.createGain();
  eqChainGain.gain.value = 0.0;
  const eqBypassGain = ctx.createGain();
  eqBypassGain.gain.value = 1.0;

  let eqTail: AudioNode = eqPreamp;
  for (const filter of eqFilters) {
    eqTail.connect(filter);
    eqTail = filter;
  }
  eqTail.connect(eqChainGain);

  masterOutputGain.connect(eqBypassGain);
  eqBypassGain.connect(ctx.destination);

  return {
    version: GRAPH_VERSION,
    ctx,
    sourceNode,
    pitchDryGain,
    pitchWetGain,
    pitchStageOutput,
    shifter: null,
    masterDryGain,
    masterOutputGain,
    reverbSendGain,
    convolver,
    reverbHighpass,
    reverbWetGain,
    reverbConnected: false,
    eqPreamp,
    eqFilters,
    eqChainGain,
    eqBypassGain,
    eqConnected: false,
    teardowns: { pitch: null, reverb: null, eq: null },
  };
}

export class PitchShifterController {
  private context: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private graph: AudioEffectsGraph | null = null;
  private audio: HTMLAudioElement | null = null;
  private isConnected = false;
  private suspendTimer: ReturnType<typeof setTimeout> | null = null;
  private preferredSinkId = "";

  public getContext(): AudioContext | null {
    return this.context;
  }

  public setPreferredSinkId(deviceId: string): void {
    const sinkId = !deviceId || deviceId === "default" ? "" : deviceId;
    this.preferredSinkId = sinkId;
    const ctx = this.context as
      (AudioContext & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (ctx && typeof ctx.setSinkId === "function") {
      void ctx.setSinkId(sinkId).catch(() => undefined);
    }
  }

  public attach(audio: HTMLAudioElement): void {
    if (typeof window === "undefined") return;
    const win = window as LinerAudioWindow;

    try {
      const AudioCtx = window.AudioContext || win.webkitAudioContext;
      if (!AudioCtx) {
        return;
      }

      if (!win.__liner_audio_context) {
        win.__liner_audio_context = new AudioCtx();
      }
      const ctx = win.__liner_audio_context;
      this.context = ctx;
      if (this.preferredSinkId) {
        const sinkCtx = ctx as AudioContext & {
          setSinkId?: (id: string) => Promise<void>;
        };
        if (typeof sinkCtx.setSinkId === "function") {
          void sinkCtx.setSinkId(this.preferredSinkId).catch(() => undefined);
        }
      }

      const audioObj = audio as LinerAudioElement;
      let sourceNode = audioObj.__liner_source_node;

      if (!sourceNode) {
        if (
          win.__liner_media_source_node &&
          win.__liner_media_source_node.mediaElement === audio
        ) {
          sourceNode = win.__liner_media_source_node;
          audioObj.__liner_source_node = sourceNode;
        } else {
          try {
            sourceNode = ctx.createMediaElementSource(audio);
            audioObj.__liner_source_node = sourceNode;
            win.__liner_media_source_node = sourceNode;
          } catch (sourceErr: unknown) {
            if (win.__liner_media_source_node) {
              sourceNode = win.__liner_media_source_node;
              audioObj.__liner_source_node = sourceNode;
            } else {
              throw sourceErr;
            }
          }
        }
      }

      if (!sourceNode) {
        return;
      }

      const isCompleteGraph = (
        g: AudioEffectsGraph | StaleAudioEffectsGraph | undefined,
      ): g is AudioEffectsGraph => {
        return Boolean(
          g &&
          g.version === GRAPH_VERSION &&
          g.sourceNode === sourceNode &&
          g.convolver &&
          g.reverbWetGain &&
          g.reverbSendGain &&
          g.pitchStageOutput &&
          g.masterOutputGain &&
          g.masterDryGain &&
          g.eqPreamp &&
          g.eqChainGain &&
          g.eqBypassGain &&
          g.eqFilters?.length === EQ_BANDS.length,
        );
      };

      const existingGraph =
        audioObj.__liner_pitch_graph || win.__liner_pitch_graph;
      let graph: AudioEffectsGraph;

      if (isCompleteGraph(existingGraph)) {
        graph = existingGraph;
      } else {
        if (existingGraph) disposeStaleGraph(existingGraph);
        delete audioObj.__liner_pitch_graph;
        delete win.__liner_pitch_graph;

        bestEffort(() => sourceNode.disconnect());

        graph = buildGraph(ctx, sourceNode);
        audioObj.__liner_pitch_graph = graph;
        win.__liner_pitch_graph = graph;
      }

      this.context = graph.ctx;
      this.sourceNode = graph.sourceNode;
      this.graph = graph;
      this.audio = audio;
      this.isConnected = true;
      this.bindPlaybackState(audio);
      this.resumeContext();
    } catch (err) {
      logger.error("AudioEffects", "Failed to attach to audio element:", err);
      this.isConnected = false;
    }
  }

  public isAttached(): boolean {
    return this.isConnected;
  }

  public resumeContext(): void {
    this.clearSuspendTimer();
    if (this.context && this.context.state === "suspended") {
      void this.context.resume().catch((err) => {
        logger.warn("AudioEffects", "AudioContext resume failed:", err);
      });
    }
    if (this.audio?.paused) this.scheduleSuspend();
  }

  private bindPlaybackState(audio: HTMLAudioElement): void {
    const audioObj = audio as LinerAudioElement;
    if (audioObj.__liner_effects_owner === this) return;
    const previous = audioObj.__liner_effects_listeners;
    for (const [type, listener] of previous ?? []) {
      audio.removeEventListener(type, listener);
    }
    const onPlay = () => this.wakeContext();
    const onIdle = () => this.scheduleSuspend();
    const listeners: [string, EventListener][] = [
      ["play", onPlay],
      ["playing", onPlay],
      ["pause", onIdle],
      ["ended", onIdle],
    ];
    for (const [type, listener] of listeners) {
      audio.addEventListener(type, listener);
    }
    audioObj.__liner_effects_listeners = listeners;
    audioObj.__liner_effects_owner = this;
  }

  private wakeContext(): void {
    this.clearSuspendTimer();
    if (this.context && this.context.state === "suspended") {
      void this.context.resume().catch(() => {});
    }
  }

  private clearSuspendTimer(): void {
    if (this.suspendTimer !== null) {
      clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }
  }

  private scheduleSuspend(): void {
    this.clearSuspendTimer();
    const audio = this.audio;
    const ctx = this.context;
    if (!audio || !ctx || !audio.paused) return;
    const delay = this.graph?.reverbConnected
      ? REVERB_TAIL_SUSPEND_MS
      : IDLE_SUSPEND_MS;
    this.suspendTimer = setTimeout(() => {
      this.suspendTimer = null;
      if (audio.paused && ctx.state === "running") {
        void ctx.suspend().catch(() => {});
      }
    }, delay);
  }

  public update(
    arg1: number | AudioEffectsParams,
    arg2?: boolean,
    arg3?: boolean,
    arg4?: number,
  ): void {
    if (!this.isConnected || !this.context || !this.graph) {
      if (typeof window !== "undefined") {
        const win = window as LinerAudioWindow;
        const audio =
          win.__liner_audio ||
          (typeof document !== "undefined"
            ? (document.getElementById(
                "liner-audio",
              ) as HTMLAudioElement | null)
            : null);
        if (audio) {
          this.attach(audio);
        }
      }
      if (!this.isConnected || !this.context || !this.graph) {
        return;
      }
    }

    this.resumeContext();

    let semitones = 0;
    let isPitchLinked = true;
    let isReverbEnabled = false;
    let reverbLevel = 0.35;
    let isEqEnabled = false;
    let eqGains = FLAT_EQ;

    if (typeof arg1 === "object" && arg1 !== null) {
      semitones = arg1.pitchSemitones ?? 0;
      isPitchLinked = arg1.isPitchLinked ?? true;
      isReverbEnabled = arg1.isReverbEnabled ?? false;
      reverbLevel = arg1.reverbLevel ?? 0.35;
      isEqEnabled = arg1.isEqEnabled ?? false;
      eqGains = arg1.eqGains ?? FLAT_EQ;
    } else {
      semitones = typeof arg1 === "number" ? arg1 : 0;
      isPitchLinked = arg2 ?? true;
      isReverbEnabled = arg3 ?? false;
      reverbLevel = arg4 ?? 0.35;
    }

    const isPitchActive = !isPitchLinked && Math.abs(semitones) >= 0.05;
    const now = this.context.currentTime;

    setPitchStage(this.graph, isPitchActive, semitones, now);

    const reverbWet =
      isReverbEnabled && reverbLevel > 0.01
        ? Math.min(1.2, Math.max(0, reverbLevel))
        : 0;
    setReverbStage(this.graph, reverbWet, now);

    const eqActive = isEqActive(isEqEnabled, eqGains);
    setEqStage(this.graph, eqActive, eqActive ? eqGains : FLAT_EQ, now);
  }
}

export const pitchShifter = new PitchShifterController();

if (import.meta.hot) {
  import.meta.hot.accept();
}

import { useEffect, useRef } from "react";
import { usePlayerStore } from "@/features/player";
import { dispatchMprisAction } from "./actions";
import {
  hasMeaningfulChange,
  toPayload,
  type MprisPayloadOptions,
} from "./payload";

const PLAYING_RESYNC_DRIFT_MS = 1_500;
const PAUSED_RESYNC_DRIFT_MS = 250;

interface SentPosition {
  positionMs: number;
  at: number;
  rate: number;
  playing: boolean;
}

type SendState = (
  state?: ReturnType<typeof usePlayerStore.getState>,
  explicitSeek?: boolean,
) => void;

export function useMprisSync(): void {
  const sentPositionRef = useRef<SentPosition | null>(null);
  const sendRef = useRef<SendState | null>(null);
  const handledActionRef = useRef(0);
  const activeAckRef = useRef<number | null>(null);
  const sentDuringActionRef = useRef(false);

  useEffect(() => {
    const api =
      typeof window !== "undefined" ? window.linerElectron : undefined;
    if (api?.platform !== "linux" || !api.mprisUpdateState) return;

    let active = true;
    const send: SendState = (
      state = usePlayerStore.getState(),
      explicitSeek = false,
    ) => {
      if (!active) return;
      const ackId = activeAckRef.current;
      if (ackId !== null) sentDuringActionRef.current = true;
      const options: MprisPayloadOptions = {
        explicitSeek,
        volumeAckId: ackId,
        handledVolumeActionId: handledActionRef.current,
      };
      const payload = toPayload(state, options);
      sentPositionRef.current = {
        positionMs: state.positionMs,
        at: Date.now(),
        rate: payload.playbackRate ?? 1,
        playing: state.status === "playing",
      };
      api.mprisUpdateState?.(payload);
    };
    sendRef.current = send;

    send();
    const unsubscribe = usePlayerStore.subscribe((state, prev) => {
      const explicitSeek = state.seekRevision !== prev.seekRevision;
      if (hasMeaningfulChange(state, prev)) {
        send(state, explicitSeek);
        return;
      }
      if (explicitSeek) {
        send(state, true);
        return;
      }
      if (state.positionMs === prev.positionMs) return;
      const sent = sentPositionRef.current;
      if (!sent) {
        send(state);
        return;
      }
      const expected = sent.playing
        ? sent.positionMs + (Date.now() - sent.at) * sent.rate
        : sent.positionMs;
      const allowedDrift = sent.playing
        ? PLAYING_RESYNC_DRIFT_MS
        : PAUSED_RESYNC_DRIFT_MS;
      if (Math.abs(state.positionMs - expected) > allowedDrift) {
        send(state);
      }
    });

    return () => {
      active = false;
      sendRef.current = null;
      sentPositionRef.current = null;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const api =
      typeof window !== "undefined" ? window.linerElectron : undefined;
    if (api?.platform !== "linux" || !api.onMprisAction) return;

    return api.onMprisAction((action) => {
      if (!action || typeof action !== "object") return;
      if (
        action.type === "setVolume" &&
        typeof action.actionId === "number" &&
        Number.isFinite(action.actionId)
      ) {
        handledActionRef.current = Math.max(
          handledActionRef.current,
          action.actionId,
        );
        activeAckRef.current = action.actionId;
        sentDuringActionRef.current = false;
        dispatchMprisAction(action);
        if (!sentDuringActionRef.current) sendRef.current?.();
        activeAckRef.current = null;
        return;
      }
      dispatchMprisAction(action);
    });
  }, []);
}

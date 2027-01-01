import type {
  PlaybackCommand,
  PlaybackItem,
  PlaybackSession,
} from "@/shared/realtime/protocol";

const RESTART_AFTER_MS = 3_000;

export function positionOf(
  session: PlaybackSession,
  queue: PlaybackItem[],
  now: number,
): number {
  const { positionMs, playing, waiting, serverTime, rate } = session;
  const at =
    playing && !waiting
      ? positionMs + Math.max(0, now - serverTime) * rate
      : positionMs;
  const durationMs = queue[session.index]?.track.durationMs;
  return Math.round(durationMs ? Math.min(at, durationMs) : at);
}

function step(
  session: PlaybackSession,
  queue: PlaybackItem[],
  dir: 1 | -1,
): number {
  const missing = new Set(session.missing);
  for (let hop = 1; hop < queue.length; hop += 1) {
    const slot = session.index + hop * dir;
    if ((slot < 0 || slot >= queue.length) && session.repeat !== "all") break;
    const index = (slot + queue.length) % queue.length;
    if (!missing.has(queue[index]!.key)) return index;
  }
  return session.index;
}

export function predict(
  session: PlaybackSession,
  queue: PlaybackItem[],
  command: PlaybackCommand,
  now: number,
): { session: PlaybackSession; queue: PlaybackItem[] } {
  const here = positionOf(session, queue, now);
  const with_ = (
    patch: Partial<PlaybackSession>,
    items: PlaybackItem[] = queue,
  ) => ({
    session: { ...session, positionMs: here, serverTime: now, ...patch },
    queue: items,
  });
  const go = (index: number) =>
    index === session.index
      ? with_({})
      : with_({ index, positionMs: 0, playing: true, waiting: true });
  const indexOf = (item: PlaybackItem | undefined, items: PlaybackItem[]) =>
    Math.max(0, item ? items.indexOf(item) : 0);
  const current = queue[session.index];

  switch (command.type) {
    case "play":
      return with_({ playing: true });
    case "pause":
      return with_({ playing: false, waiting: false });
    case "seek":
      return with_({ positionMs: command.positionMs });
    case "next":
      return go(step(session, queue, 1));
    case "previous":
      return here > RESTART_AFTER_MS
        ? with_({ positionMs: 0 })
        : go(step(session, queue, -1));
    case "jump":
      return go(command.index);
    case "shuffle":
      return with_({ shuffle: command.on });
    case "repeat":
      return with_({ repeat: command.mode });
    case "clear":
      return with_({ index: 0, endless: null }, current ? [current] : []);
    case "remove": {
      const items = queue.filter((_, index) => index !== command.index);
      return with_({ index: indexOf(current, items) }, items);
    }
    case "move": {
      const items = [...queue];
      items.splice(command.to, 0, ...items.splice(command.from, 1));
      return with_({ index: indexOf(current, items) }, items);
    }
    case "put": {
      const items = queue.filter(
        (item) => item === current || item.track.id !== command.item.track.id,
      );
      const key = Math.max(-1, ...queue.map((item) => item.key)) + 1;
      items.splice(
        command.next ? indexOf(current, items) + 1 : items.length,
        0,
        { ...command.item, key },
      );
      return with_({ index: indexOf(current, items) }, items);
    }
    case "volume":
    case "sound":
      return { session, queue };
  }
}

import { useState } from "react";
import { usePlayerStore } from "./store/playerStore";

/** which way the queue went on the last track change: 1 forward, -1 back */
export function useTrackTurn(): 1 | -1 {
  const id = usePlayerStore((s) => s.currentTrack?.id);
  const index = usePlayerStore((s) => s.currentIndex);
  const [seen, setSeen] = useState<{
    id: string | undefined;
    index: number;
    turn: 1 | -1;
  }>({ id, index, turn: 1 });

  if (seen.id === id && seen.index === index) return seen.turn;
  const turn =
    seen.id === id ? seen.turn : index >= 0 && index < seen.index ? -1 : 1;
  setSeen({ id, index, turn });
  return turn;
}

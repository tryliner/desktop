import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { extendRanks, orderByRank, type Ranks } from "../lib/order";
import { useFriendsStore } from "../store/useFriendsStore";

const PRESENCE_REFRESH_MS = 20_000;

function hasKnown(allowed: boolean): boolean {
  return allowed && useFriendsStore.getState().friendsStatus === "ready";
}

export function useOnlineFirstFriends(open: boolean, startWithKnown = false) {
  const friends = useFriendsStore((state) => state.friends);
  const status = useFriendsStore((state) => state.friendsStatus);
  const [settled, setSettled] = useState(() => hasKnown(startWithKnown));
  const ranks = useRef<Ranks>(new Map());

  useLayoutEffect(() => {
    if (!open) return;
    ranks.current = new Map();
    setSettled(hasKnown(startWithKnown));
  }, [open, startWithKnown]);

  useEffect(() => {
    if (!open) return;
    let current = true;
    void useFriendsStore
      .getState()
      .load()
      .then(() => {
        if (current) setSettled(true);
      });
    const timer = setInterval(() => {
      void useFriendsStore.getState().refreshPresence();
    }, PRESENCE_REFRESH_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [open]);

  const entries = useMemo(() => {
    if (!settled) return [];
    ranks.current = extendRanks(friends, ranks.current);
    return orderByRank(friends, ranks.current);
  }, [friends, settled]);

  return { entries, status: settled ? status : ("loading" as const) };
}

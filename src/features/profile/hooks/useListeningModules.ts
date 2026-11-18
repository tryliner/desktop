import { useEffect, useState } from "react";
import { api } from "@/shared/api";
import { listeningModules } from "../lib/listeningModules";
import type { ProfileModule } from "../model/types";

const NO_MODULES: ProfileModule[] = [];

export function useListeningModules(
  profileRef: string | null,
  open: boolean,
): ProfileModule[] {
  const [loaded, setLoaded] = useState<{
    ref: string;
    modules: ProfileModule[];
  } | null>(null);

  useEffect(() => {
    if (!profileRef || !open) return;
    let alive = true;
    api
      .getProfile(profileRef)
      .then((view) => {
        if (alive)
          setLoaded({
            ref: profileRef,
            modules: listeningModules(
              view.columns.flat() as Parameters<typeof listeningModules>[0],
            ),
          });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [profileRef, open]);

  return loaded?.ref === profileRef ? loaded.modules : NO_MODULES;
}

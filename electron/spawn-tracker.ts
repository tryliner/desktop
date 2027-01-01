import {
  execFile as nodeExecFile,
  type ChildProcess,
} from "node:child_process";
import { bestEffort } from "./best-effort.js";

const spawnedChildren = new Set<ChildProcess>();

export const execFile = ((...args: Parameters<typeof nodeExecFile>) => {
  const child = nodeExecFile(...args);
  spawnedChildren.add(child);
  child.once("exit", () => spawnedChildren.delete(child));
  child.once("error", () => spawnedChildren.delete(child));
  return child;
}) as typeof nodeExecFile;

export function killSpawnedChildren() {
  for (const child of spawnedChildren) {
    bestEffort(() => child.kill());
  }
  spawnedChildren.clear();
}

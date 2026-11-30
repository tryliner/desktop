// Runs the decipher snippet youtubei.js extracts from YouTube's player script (signature and
// n transforms). It is remote code, so it runs here, in the hidden worker window on
// youtube.com, never in the app's own renderer where window.linerElectron lives.

type PlayerProcess = (n: string, sp: string, sig: string) => unknown;

const MAX_CACHED_SCRIPTS = 4;
const compiled = new Map<string, PlayerProcess>();

function compile(script: string): PlayerProcess {
  const cached = compiled.get(script);
  if (cached) return cached;
  // the snippet ends with youtubei.js's `function process(n, sp, s)`. The arguments get names
  // the player code cannot declare itself, so a top-level `var n` in it cannot shadow them
  const fn = new Function(
    "__linerN",
    "__linerSp",
    "__linerSig",
    `${script}\nreturn process(__linerN, __linerSp, __linerSig);`,
  );
  const run = fn as PlayerProcess;
  compiled.set(script, run);
  while (compiled.size > MAX_CACHED_SCRIPTS) {
    const oldest = compiled.keys().next().value;
    if (oldest === undefined) break;
    compiled.delete(oldest);
  }
  return run;
}

export interface PlayerEvalEnv {
  n: string;
  sp: string;
  sig: string;
}

/** only plain string fields go back over ipc */
export function evalPlayerScript(
  script: string,
  env: PlayerEvalEnv,
): Record<string, string> {
  const result = compile(script)(env.n, env.sp, env.sig);
  const out: Record<string, string> = {};
  if (result && typeof result === "object") {
    for (const [key, value] of Object.entries(result)) {
      if (typeof value === "string") out[key] = value;
    }
  }
  return out;
}

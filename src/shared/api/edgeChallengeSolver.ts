export type ChallengeOp =
  | { op: "xor"; mask: number[] }
  | { op: "add"; delta: number }
  | { op: "rotl"; bits: number }
  | { op: "rev" }
  | { op: "swap"; i: number; j: number };

export interface EdgeChallengePayload {
  seed: string;
  rounds: number;
  ops: ChallengeOp[];
  payload: string;
}

function h2b(h: string): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(new ArrayBuffer(h.length / 2));
  for (let i = 0; i < b.length; i += 1) {
    b[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  }
  return b;
}

function b2a(s: string): number[] {
  const raw = atob(s);
  const out: number[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    out.push(raw.charCodeAt(i));
  }
  return out;
}

function inv(buf: number[], step: ChallengeOp): void {
  if (step.op === "xor") {
    for (let i = 0; i < buf.length; i += 1) {
      buf[i] = (buf[i]! ^ step.mask[i % step.mask.length]!) & 0xff;
    }
  } else if (step.op === "add") {
    for (let i = 0; i < buf.length; i += 1) {
      buf[i] = (buf[i]! - step.delta + 256) & 0xff;
    }
  } else if (step.op === "rotl") {
    for (let i = 0; i < buf.length; i += 1) {
      const v = buf[i]!;
      buf[i] = ((v >>> step.bits) | (v << (8 - step.bits))) & 0xff;
    }
  } else if (step.op === "rev") {
    buf.reverse();
  } else if (step.op === "swap") {
    const t = buf[step.i]!;
    buf[step.i] = buf[step.j]!;
    buf[step.j] = t;
  }
}

export async function solveEdgeChallenge(
  c: EdgeChallengePayload,
): Promise<string> {
  const alg = ["SHA", "256"].join("-");
  let st: Uint8Array<ArrayBuffer> = h2b(c.seed);
  for (let i = 0; i < c.rounds; i += 1) {
    st = new Uint8Array(await crypto.subtle.digest(alg, st));
  }

  const bytes = b2a(c.payload);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = (bytes[i]! ^ st[i % st.length]!) & 0xff;
  }

  for (let k = c.ops.length - 1; k >= 0; k -= 1) {
    inv(bytes, c.ops[k]!);
  }

  return new TextDecoder().decode(new Uint8Array(bytes));
}

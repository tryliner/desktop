import { describe, expect, it } from "vitest";
import { solveEdgeChallenge } from "./edgeChallengeSolver";

describe("solveEdgeChallenge", () => {
  it("solves a variative challenge payload using WebCrypto SHA-256", async () => {
    const key = "liner_edge_key_test_123456";
    const seed = "00112233445566778899aabbccddeeff";
    const rounds = 5;

    // Build expected challenge in test using WebCrypto
    let state = new Uint8Array(16);
    for (let i = 0; i < 16; i += 1) {
      state[i] = parseInt(seed.slice(i * 2, i * 2 + 2), 16);
    }
    for (let r = 0; r < rounds; r += 1) {
      state = new Uint8Array(await crypto.subtle.digest("SHA-256", state));
    }

    const bytes = [...new TextEncoder().encode(key)];
    // Apply ops: add 7, rev, xor [3, 5]
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = (bytes[i]! + 7) & 0xff;
    bytes.reverse();
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = (bytes[i]! ^ [3, 5][i % 2]!) & 0xff;
    }
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = (bytes[i]! ^ state[i % state.length]!) & 0xff;
    }

    const payload = btoa(String.fromCharCode(...bytes));
    const solved = await solveEdgeChallenge({
      seed,
      rounds,
      ops: [
        { op: "add", delta: 7 },
        { op: "rev" },
        { op: "xor", mask: [3, 5] },
      ],
      payload,
    });
    expect(solved).toBe(key);
  });
});

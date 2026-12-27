import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RealtimeClient, RealtimeError } from "./realtimeClient";

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }

  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }

  close(code = 1000) {
    this.readyState = 3;
    this.onclose?.({ code });
  }

  open() {
    this.readyState = 1;
    this.onopen?.();
  }

  receive(message: unknown) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }

  /** answers the request the client sent last */
  answer(result: unknown) {
    const last = this.sent[this.sent.length - 1];
    this.receive({ re: last?.id, ok: true, result });
  }
}

const HELLO = {
  userId: "u1",
  connectionId: "c1",
  serverTime: 1,
  tokenExpiresAt: 2,
};

function build(tokens: (string | null)[] = ["token-1"], signedIn = false) {
  let call = 0;
  const token = vi.fn(
    async () => tokens[Math.min(call++, tokens.length - 1)] ?? null,
  );
  const client = new RealtimeClient({
    url: () => "wss://api.test/v1/realtime/ws",
    signedIn: () => signedIn,
    token,
    device: { platform: "windows", clientVersion: "1.2.3" },
    createSocket: (url) => new FakeSocket(url) as unknown as WebSocket,
    random: () => 0,
  });
  return { client, token };
}

const last = () => FakeSocket.all[FakeSocket.all.length - 1]!;

async function signedIn(client: RealtimeClient) {
  client.start();
  await vi.advanceTimersByTimeAsync(0);
  last().open();
  last().answer(HELLO);
  await vi.advanceTimersByTimeAsync(0);
}

describe("RealtimeClient", () => {
  it("follows the clock of this computer when it is moved", async () => {
    const { client } = build();
    await signedIn(client);
    const real = Date.now() + 30_000;
    vi.setSystemTime(Date.now() - 60_000);
    client.nudge();
    await vi.advanceTimersByTimeAsync(80);
    last().answer({ serverTime: real });
    await vi.advanceTimersByTimeAsync(0);
    expect(Math.abs(client.serverNow() - real)).toBeLessThan(100);
    client.stop();
  });

  beforeEach(() => {
    vi.useFakeTimers();
    FakeSocket.all = [];
  });
  afterEach(() => vi.useRealTimers());

  it("signs in with hello and tells who listens when it is open", async () => {
    const { client } = build();
    const opened = vi.fn();
    client.onOpen(opened);
    await signedIn(client);

    expect(last().sent[0]).toMatchObject({
      v: 1,
      type: "hello",
      payload: {
        token: "token-1",
        platform: "windows",
        clientVersion: "1.2.3",
        apiVersion: 2,
      },
    });
    expect(client.state).toBe("open");
    expect(opened).toHaveBeenCalledTimes(1);
    client.stop();
  });

  it("answers a request with the server's result and rejects with its error code", async () => {
    const { client } = build();
    await signedIn(client);

    const ok = client.request("np.clear", {});
    last().answer({});
    await expect(ok).resolves.toEqual({});

    const refused = client.request("np.watch", { userId: "u2" });
    const sent = last().sent[last().sent.length - 1];
    last().receive({
      re: sent?.id,
      ok: false,
      error: { code: "forbidden", message: "no" },
    });
    await expect(refused).rejects.toMatchObject({ code: "forbidden" });
    client.stop();
  });

  it("refuses requests while the socket is not open", async () => {
    const { client } = build();
    await expect(client.request("ping", {})).rejects.toBeInstanceOf(
      RealtimeError,
    );
  });

  it("delivers server events to listeners", async () => {
    const { client } = build();
    await signedIn(client);
    const seen = vi.fn();
    const off = client.on("np.changed", seen);

    last().receive({ event: "np.changed", payload: { userId: "u2" } });
    off();
    last().receive({ event: "np.changed", payload: { userId: "u3" } });

    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen).toHaveBeenCalledWith({ userId: "u2" });
    client.stop();
  });

  it("reconnects with backoff after a restart and signs in again with a fresh token", async () => {
    const { client, token } = build(["token-1", "token-2"]);
    const opened = vi.fn();
    client.onOpen(opened);
    await signedIn(client);

    last().close(4100);
    expect(client.state).toBe("idle");
    expect(FakeSocket.all).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(FakeSocket.all).toHaveLength(2);
    last().open();
    expect(last().sent[0]).toMatchObject({ payload: { token: "token-2" } });
    last().answer(HELLO);
    await vi.advanceTimersByTimeAsync(0);

    expect(opened).toHaveBeenCalledTimes(2);
    expect(token).toHaveBeenCalledTimes(2);
    client.stop();
  });

  it("retries at once with a new token when the old one was refused, then backs off", async () => {
    const { client } = build(["old", "new"]);
    await signedIn(client);

    last().close(4004);
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeSocket.all).toHaveLength(2);

    last().close(4003);
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeSocket.all).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(FakeSocket.all).toHaveLength(3);
    client.stop();
  });

  it("sends the new access token when the session is about to expire", async () => {
    const { client } = build(["token-1", "token-2"]);
    await signedIn(client);

    last().receive({
      event: "session.expiring",
      payload: { tokenExpiresAt: 9 },
    });
    await vi.advanceTimersByTimeAsync(0);

    expect(last().sent[last().sent.length - 1]).toMatchObject({
      type: "auth.refresh",
      payload: { token: "token-2" },
    });
    client.stop();
  });

  it("stays idle without a token and connects when nudged after sign-in", async () => {
    const { client } = build([null, "token-1"]);
    client.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeSocket.all).toHaveLength(0);

    client.nudge();
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeSocket.all).toHaveLength(1);
    client.stop();
  });

  it("does not reconnect after stop", async () => {
    const { client } = build();
    await signedIn(client);
    client.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(client.state).toBe("idle");
  });

  it("replaces a dead socket soon after the network comes back", async () => {
    const { client } = build();
    await signedIn(client);
    const dead = last();
    dead.close = vi.fn();

    client.nudge();
    expect(dead.sent[dead.sent.length - 1]).toMatchObject({ type: "ping" });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(FakeSocket.all).toHaveLength(2);
    client.stop();
  });

  it("keeps a socket that answers the check", async () => {
    const { client } = build();
    await signedIn(client);
    client.nudge();
    last().answer({ serverTime: 1 });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(client.state).toBe("open");
    client.stop();
  });

  it("gives up on a socket that never opens", async () => {
    const { client } = build();
    client.start();
    await vi.advanceTimersByTimeAsync(0);
    last().close = vi.fn();
    await vi.advanceTimersByTimeAsync(12_000);
    expect(FakeSocket.all).toHaveLength(2);
    client.stop();
  });

  it("tries again when a signed-in session got no token", async () => {
    const { client } = build([null, "token-1"], true);
    client.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeSocket.all).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(FakeSocket.all).toHaveLength(1);
    client.stop();
  });
});

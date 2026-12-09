import { net as electronNet } from "electron";
import { fetchCoverData } from "./cover-fetch.js";
import {
  signCoverUrl,
  signRequest,
  signRawPayload,
  syncServerTime,
  getServerTimeOffset,
  type SignRequestInput,
} from "./crypto.js";
import { setEdgeKey } from "./edge-headers.js";
import { errorText } from "./errors.js";
import { handleTrusted, onTrusted } from "./ipc-guard.js";

export function registerSignerIpc() {
  handleTrusted("signer:sign-cover-url", (_event, payload: string) => {
    try {
      return signCoverUrl(payload);
    } catch (err) {
      console.error("\x1b[41;37m signer \x1b[0m signCoverUrl error:", err);
      return payload;
    }
  });

  handleTrusted("covers:fetch-local", (_event, url: unknown) =>
    fetchCoverData(url, (target, init) => electronNet.fetch(target, init)),
  );

  onTrusted("edge:set-key", (_event, key: unknown) => setEdgeKey(key));

  handleTrusted("signer:sign-request", (_event, request: SignRequestInput) => {
    try {
      return signRequest(request);
    } catch (err) {
      console.error("\x1b[41;37m signer \x1b[0m signRequest error:", err);
      return { error: errorText(err) };
    }
  });

  handleTrusted(
    "signer:sign-raw-payload",
    (_event, payload: number[] | Uint8Array) => {
      try {
        const buf = Buffer.from(payload);
        return signRawPayload(buf);
      } catch (err) {
        console.error("\x1b[41;37m signer \x1b[0m signRawPayload error:", err);
        return "";
      }
    },
  );

  handleTrusted(
    "signer:sync-time",
    (_event, dateHeaderOrMs: string | number) => {
      try {
        return syncServerTime(dateHeaderOrMs);
      } catch (err) {
        console.error("\x1b[41;37m signer \x1b[0m syncServerTime error:", err);
        return 0;
      }
    },
  );

  handleTrusted("signer:get-time-offset", () => {
    return getServerTimeOffset();
  });
}

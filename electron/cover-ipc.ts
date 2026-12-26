import { net as electronNet } from "electron";
import { fetchCoverData } from "./cover-fetch.js";
import { setEdgeKey } from "./edge-headers.js";
import { handleTrusted, onTrusted } from "./ipc-guard.js";

export function registerCoverIpc() {
  handleTrusted("covers:fetch-local", (_event, url: unknown) =>
    fetchCoverData(url, (target, init) => electronNet.fetch(target, init)),
  );

  onTrusted("edge:set-key", (_event, key: unknown) => setEdgeKey(key));
}

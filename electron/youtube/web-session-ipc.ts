import { handleTrusted } from "../ipc-guard.js";
import { connect, disconnect, status } from "./web-session-store.js";
import { ping, player } from "./web-session-request.js";

const MAX_PASTE_LENGTH = 64_000;

export function registerYoutubeWebSessionIpc(): void {
  handleTrusted("youtube-web:status", () => status());
  handleTrusted("youtube-web:connect", (_event, text: unknown) => {
    if (typeof text !== "string" || text.length > MAX_PASTE_LENGTH)
      throw new Error("invalid web session");
    return connect(text);
  });
  handleTrusted("youtube-web:disconnect", () => disconnect());
  handleTrusted("youtube-web:player", (_event, payload: unknown) =>
    player(payload),
  );
  handleTrusted("youtube-web:ping", (_event, payload: unknown) =>
    ping(payload),
  );
}

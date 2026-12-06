import { parseAnnouncement } from "../lib/parseAnnouncement";
import {
  onAnnouncementEvent,
  useAnnouncementStore,
} from "../store/announcementStore";

const BUILDER_URL = "http://127.0.0.1:5199";

export function startPreviewBridge(): () => void {
  const source = new EventSource(`${BUILDER_URL}/events`);

  source.onmessage = (event) => {
    const message = JSON.parse(event.data) as {
      type: "show" | "hide";
      announcement?: unknown;
    };
    const store = useAnnouncementStore.getState();
    if (message.type === "hide") {
      store.hide();
      return;
    }
    const announcement = parseAnnouncement(message.announcement);
    if (announcement) store.show(announcement);
  };

  const unsubscribe = onAnnouncementEvent((event) => {
    void fetch(`${BUILDER_URL}/report`, {
      method: "POST",
      body: JSON.stringify(event),
    }).catch(() => undefined);
  });

  return () => {
    unsubscribe();
    source.close();
  };
}

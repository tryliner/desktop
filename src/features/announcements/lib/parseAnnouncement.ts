import type {
  Announcement,
  AnnouncementAction,
  AnnouncementButton,
  AnnouncementMedia,
} from "../types";

export const MAX_BUTTONS = 2;

const ACTIONS: readonly AnnouncementAction[] = [
  "link",
  "page",
  "settings",
  "close",
];

function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function parseMedia(value: unknown): AnnouncementMedia | null {
  const media = record(value);
  if (!media || !text(media.url)) return null;
  return {
    type: oneOf(media.type, ["image", "video"], "image"),
    url: text(media.url),
    ratio: oneOf(media.ratio, ["16 / 9", "2 / 1", "3 / 1", "4 / 5"], "16 / 9"),
  };
}

function parseButton(value: unknown): AnnouncementButton | null {
  const button = record(value);
  if (!button || !text(button.label).trim()) return null;
  if (!ACTIONS.includes(button.action as AnnouncementAction)) return null;
  return {
    label: text(button.label).trim(),
    action: button.action as AnnouncementAction,
    target: text(button.target).trim(),
  };
}

export function parseAnnouncement(value: unknown): Announcement | null {
  const source = record(value);
  if (!source || !text(source.id)) return null;
  const buttons = Array.isArray(source.buttons) ? source.buttons : [];
  return {
    id: text(source.id),
    kind: oneOf(source.kind, ["modal", "card"], "modal"),
    layout: oneOf(source.layout, ["stacked", "overlay"], "stacked"),
    size: oneOf(source.size, ["sm", "md", "lg"], "md"),
    align: oneOf(source.align, ["left", "center"], "left"),
    media: parseMedia(source.media),
    title: text(source.title),
    body: text(source.body),
    buttons: buttons
      .map(parseButton)
      .filter((button): button is AnnouncementButton => button !== null)
      .slice(0, MAX_BUTTONS),
  };
}

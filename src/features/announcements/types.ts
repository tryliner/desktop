export type AnnouncementKind = "modal" | "card";

export type AnnouncementLayout = "stacked" | "overlay";

export type AnnouncementSize = "sm" | "md" | "lg";

export type AnnouncementRatio = "16 / 9" | "2 / 1" | "3 / 1" | "4 / 5";

export type AnnouncementAlign = "left" | "center";

export type AnnouncementAction = "link" | "page" | "settings" | "close";

export interface AnnouncementMedia {
  type: "image" | "video";
  url: string;
  ratio: AnnouncementRatio;
}

export interface AnnouncementButton {
  label: string;
  action: AnnouncementAction;
  target: string;
}

export interface Announcement {
  id: string;
  kind: AnnouncementKind;
  layout: AnnouncementLayout;
  size: AnnouncementSize;
  align: AnnouncementAlign;
  media: AnnouncementMedia | null;
  title: string;
  body: string;
  buttons: AnnouncementButton[];
}

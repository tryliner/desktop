import type {
  LayoutBody,
  LayoutModule,
  ProfileModuleInfo,
} from "../model/modules";
import type { DraftCard } from "../model/types";

export function draftFrom(modules: LayoutModule[]): DraftCard[] {
  return modules.map((module) => ({
    key: module.id,
    id: module.id,
    type: module.type,
    x: module.x,
    y: module.y,
    w: module.w,
    h: module.h,
    visibility: module.visibility,
    settings: { ...module.settings },
  }));
}

function normalized(cards: DraftCard[]): string {
  return JSON.stringify(
    [...cards]
      .sort((a, b) => a.key.localeCompare(b.key))
      .map(({ key, type, x, y, w, h, visibility, settings }) => [
        key,
        type,
        x,
        y,
        w,
        h,
        visibility,
        Object.keys(settings)
          .sort()
          .map((name) => [name, settings[name]]),
      ]),
  );
}

export function sameDraft(a: DraftCard[], b: DraftCard[]): boolean {
  return normalized(a) === normalized(b);
}

export function layoutBody(revision: number, cards: DraftCard[]): LayoutBody {
  return {
    revision,
    modules: cards.map((card) => ({
      ...(card.id ? { id: card.id } : {}),
      type: card.type,
      x: card.x,
      y: card.y,
      w: card.w,
      h: card.h,
      visibility: card.visibility,
      settings: card.settings,
    })),
  };
}

let nextKey = 0;

export function newCard(info: ProfileModuleInfo): DraftCard {
  nextKey += 1;
  const size = info.sizes[0] ?? { w: 1, h: 2 };
  return {
    key: `new-${nextKey}`,
    type: info.type,
    x: 0,
    y: 0,
    w: size.w,
    h: size.h,
    visibility: info.defaultVisibility,
    settings: Object.fromEntries(
      info.settings.map((setting) => [setting.name, setting.default]),
    ),
  };
}

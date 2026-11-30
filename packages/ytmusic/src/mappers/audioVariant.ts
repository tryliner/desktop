import type { TrackAudioVariant } from "../types";
import { asRecord } from "../json";

const GREYED_OUT = "MUSIC_ITEM_RENDERER_DISPLAY_POLICY_GREY_OUT";

function rendererOf(raw: unknown) {
  const item = asRecord(raw);
  return asRecord(item?.musicResponsiveListItemRenderer) ?? item;
}

/**
 * A greyed out row youtube music itself cannot play: no play endpoint on its play button (nor
 * anywhere in the row) and no menu. The tracks of an upcoming album not released yet look like
 * this; every client answers "Video unavailable" for their videos. A premium-only row is greyed
 * out too but keeps its menu (the song exists), so it is not taken for one.
 */
export function isUnplayableRow(raw: unknown): boolean {
  const renderer = rendererOf(raw);
  if (!renderer || renderer.musicItemRendererDisplayPolicy !== GREYED_OUT)
    return false;
  return (
    !renderer.menu && !JSON.stringify(renderer).includes('"watchEndpoint"')
  );
}

/**
 * An unplayable row whose title opens youtube music's Premium upsell dialog (an album released to
 * Premium subscribers first) rather than waiting for a release date.
 */
export function isPremiumUpsellRow(raw: unknown): boolean {
  const renderer = rendererOf(raw);
  return (
    isUnplayableRow(renderer) &&
    JSON.stringify(renderer).includes('"panelId":"PApremium_upsell"')
  );
}

export function audioVariantOf(raw: unknown): TrackAudioVariant | undefined {
  const renderer = rendererOf(raw);
  if (!renderer) return undefined;
  if (renderer.musicItemRendererDisplayPolicy === GREYED_OUT)
    // greyed out but playable: the album's row is premium-only, the song plays
    return isUnplayableRow(renderer) ? undefined : "premium-only";
  if (JSON.stringify(renderer).includes('"MUSIC_VIDEO_TYPE_OMV"'))
    return "music-video";
  return undefined;
}

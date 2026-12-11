import { describe, expect, it } from "vitest";
import {
  audioVariantOf,
  isPremiumUpsellRow,
  isUnplayableRow,
} from "../src/mappers/audioVariant";

const row = (renderer: Record<string, unknown>) => ({
  musicResponsiveListItemRenderer: {
    playlistItemData: { videoId: "abcdefghijk" },
    ...renderer,
  },
});

const GREYED = {
  musicItemRendererDisplayPolicy: "MUSIC_ITEM_RENDERER_DISPLAY_POLICY_GREY_OUT",
};
const playButton = {
  overlay: {
    musicItemThumbnailOverlayRenderer: {
      content: {
        musicPlayButtonRenderer: {
          playNavigationEndpoint: { watchEndpoint: { videoId: "abcdefghijk" } },
        },
      },
    },
  },
};
const menu = { menu: { menuRenderer: { items: [] } } };
// a track of an upcoming album as youtube music lists it before the release (2026-11)
const notOutYet = row({
  ...GREYED,
  overlay: {
    musicItemThumbnailOverlayRenderer: {
      content: {
        musicPlayButtonRenderer: { playIcon: { iconType: "PLAY_ARROW" } },
      },
    },
  },
});

describe("audioVariantOf", () => {
  it("marks greyed out album rows that still play as premium only", () => {
    expect(audioVariantOf(row({ ...GREYED, ...playButton, ...menu }))).toBe(
      "premium-only",
    );
    expect(audioVariantOf(row({ ...GREYED, ...menu }))).toBe("premium-only");
  });

  it("leaves a row that is not out yet to isUnplayableRow", () => {
    expect(audioVariantOf(notOutYet)).toBeUndefined();
  });

  it("marks official music videos", () => {
    const endpoint = {
      watchEndpoint: {
        videoId: "abcdefghijk",
        watchEndpointMusicSupportedConfigs: {
          watchEndpointMusicConfig: { musicVideoType: "MUSIC_VIDEO_TYPE_OMV" },
        },
      },
    };
    expect(audioVariantOf(row({ navigationEndpoint: endpoint }))).toBe(
      "music-video",
    );
  });

  it("leaves songs alone", () => {
    expect(audioVariantOf(row({}))).toBeUndefined();
  });
});

describe("isPremiumUpsellRow", () => {
  const upsell = {
    flexColumns: [
      {
        text: {
          runs: [
            {
              text: "Keep The Family Close",
              navigationEndpoint: {
                showDialogCommand: {
                  panelLoadingStrategy: {
                    requestTemplate: { panelId: "PApremium_upsell" },
                  },
                },
              },
            },
          ],
        },
      },
    ],
  };

  it("is an unplayable row that opens the Premium upsell", () => {
    expect(isPremiumUpsellRow(row({ ...GREYED, ...upsell }))).toBe(true);
  });

  it("is not a row that is just not out yet", () => {
    expect(isPremiumUpsellRow(notOutYet)).toBe(false);
  });

  it("is not a playable row", () => {
    expect(isPremiumUpsellRow(row({ ...upsell, ...playButton }))).toBe(false);
  });
});

describe("isUnplayableRow", () => {
  it("is a greyed out row without a play endpoint or a menu", () => {
    expect(isUnplayableRow(notOutYet)).toBe(true);
  });

  it("is not a playable or a premium-only row", () => {
    expect(isUnplayableRow(row({}))).toBe(false);
    expect(isUnplayableRow(row({ ...playButton, ...menu }))).toBe(false);
    expect(isUnplayableRow(row({ ...GREYED, ...menu }))).toBe(false);
    expect(isUnplayableRow(row({ ...GREYED, ...playButton }))).toBe(false);
  });
});

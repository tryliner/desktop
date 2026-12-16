use std::rc::Rc;

use gpui::{Rgba, rgb, rgba};

use super::{Card, Feed, Mix, Sections};

pub(in crate::pages::home) fn mock_feed() -> Feed {
  let card = |id: &'static str,
              title: &'static str,
              subtitle: &'static str,
              explicit: bool,
              duration_ms: Option<u64>| Card {
    id: id.into(),
    title: title.into(),
    subtitle: subtitle.into(),
    cover_url: None,
    art: None,
    explicit,
    duration_ms,
    activate: None,
  };
  let mix = |id: &'static str,
             title: &'static str,
             subtitle: &'static str,
             rgb_top: [u8; 3],
             rgb_bot: [u8; 3],
             tint: Rgba,
             mark: Rgba| {
    let img = image::RgbaImage::from_fn(175, 175, |x, y| {
      let t = ((x + y) as f32 / 348.).clamp(0., 1.);
      let ch = |i: usize| (rgb_top[i] as f32 + (rgb_bot[i] as f32 - rgb_top[i] as f32) * t) as u8;
      image::Rgba([ch(0), ch(1), ch(2), 255])
    });
    Mix {
      card: card(id, title, subtitle, false, None),
      cover: super::super::mix_art::dither(&image::DynamicImage::ImageRgba8(img), tint),
      tint,
      mark,
    }
  };
  Feed::Ready(Rc::new(Sections {
    mixes: vec![
      mix(
        "mix-1",
        "Mix 1",
        "Floating Points, Four Tet, Caribou",
        [244, 114, 182],
        [99, 102, 241],
        rgba(0x6366f18c),
        rgb(0xa5b4fc),
      ),
      mix(
        "mix-2",
        "Mix 2",
        "Slowdive, Alvvays, Beach House",
        [56, 189, 248],
        [16, 185, 129],
        rgba(0x10b9818c),
        rgb(0x6ee7b7),
      ),
      mix(
        "mix-3",
        "Mix 3",
        "Bicep, Overmono, Jon Hopkins",
        [251, 146, 60],
        [239, 68, 68],
        rgba(0xf973168c),
        rgb(0xfdba74),
      ),
      mix(
        "mix-4",
        "Mix 4",
        "Nils Frahm, Kiasmos, Rival Consoles",
        [192, 132, 252],
        [236, 72, 153],
        rgba(0xa855f78c),
        rgb(0xd8b4fe),
      ),
      mix(
        "mix-5",
        "Mix 5",
        "Boards of Canada, Aphex Twin, Clark",
        [56, 189, 248],
        [37, 99, 235],
        rgba(0x0ea5e98c),
        rgb(0xbae6fd),
      ),
      mix(
        "mix-6",
        "Mix 6",
        "Jamie xx, Fred again.., Romy",
        [251, 113, 133],
        [225, 29, 72],
        rgba(0xf43f5e8c),
        rgb(0xfecdd3),
      ),
    ],
    mixes_pending: false,
    popular_albums: vec![
      card("pa-1", "Cascade", "Floating Points", false, None),
      card("pa-2", "Three", "Four Tet", false, None),
      card("pa-3", "Good Lies", "Overmono", true, None),
      card("pa-4", "Souvlaki", "Slowdive", false, None),
      card("pa-5", "Immunity", "Jon Hopkins", false, None),
      card("pa-6", "In Waves", "Jamie xx", false, None),
    ],
    listening_now: vec![
      card("ln-1", "Birth4000", "Floating Points", false, Some(274_000)),
      card("ln-2", "Glue", "Bicep", false, Some(269_000)),
      card("ln-3", "Loved", "Four Tet", false, Some(244_000)),
      card("ln-4", "After the Storm", "Kali Uchis", true, Some(207_000)),
    ],
    recently_played: vec![
      card("rp-1", "Midnight Lane", "Kieran", false, Some(218_000)),
      card("rp-2", "Glass Harbor", "Maren & Sol", false, Some(192_000)),
      card("rp-3", "Open Air", "Four Tet", false, Some(238_000)),
      card("rp-4", "Alison", "Slowdive", false, Some(231_000)),
    ],
    popular_tracks: vec![
      card(
        "pt-1",
        "Opal (Four Tet Remix)",
        "Bicep",
        false,
        Some(494_000),
      ),
      card(
        "pt-2",
        "Everything You Do Is a Balloon",
        "Boards of Canada",
        false,
        Some(421_000),
      ),
      card("pt-3", "Dusk Horizon", "Sable", true, Some(245_000)),
      card(
        "pt-4",
        "Two Thousand and Seventeen",
        "Four Tet",
        false,
        Some(252_000),
      ),
    ],
    most_saved: vec![
      card("ms-1", "In Colour", "Jamie xx", false, None),
      card("ms-2", "Isles", "Bicep", false, None),
      card("ms-3", "Depression Cherry", "Beach House", false, None),
      card(
        "ms-4",
        "Music Has the Right to Children",
        "Boards of Canada",
        false,
        None,
      ),
    ],
    retry: None,
  }))
}

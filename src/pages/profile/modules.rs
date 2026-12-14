//! Profile listening modules. The caller supplies data and decoded artwork;
//! this layer does not fetch, invent account history, or start playback.
use std::{
  sync::Arc,
  time::{Duration, SystemTime},
};

use gpui::{
  Anchor, AnchoredPositionMode, Context, Div, FontWeight, MouseButton, Pixels, RenderImage, Rgba,
  Role, SharedString, Window, WindowAppearance, anchored, deferred, div, img, linear_color_stop,
  linear_gradient, point, prelude::*, px, relative, rgb, rgba, svg,
};

use super::{
  Profile,
  editor::{ModuleKind, ModuleRange},
};
use crate::shared::ui::window_colors;

#[derive(Default)]
pub(crate) enum Data<T> {
  #[default]
  Unavailable,
  #[allow(dead_code, reason = "the profile data provider is not connected yet")]
  Empty,
  #[allow(dead_code, reason = "the profile data provider is not connected yet")]
  Ready(T),
}

pub(crate) type Artwork = Option<Arc<RenderImage>>;

pub(crate) struct Track {
  pub title: SharedString,
  pub artist: SharedString,
  pub artwork: Artwork,
}

pub(crate) struct TopTracks {
  pub tracks: Vec<Track>,
  pub listened_ms: Option<u64>,
}

pub(crate) struct Artist {
  pub name: SharedString,
  pub artwork: Artwork,
}

pub(crate) struct RecentTrack {
  pub track: Track,
  pub played_at: Option<SystemTime>,
}

pub(crate) struct Playlist {
  pub title: SharedString,
  pub artwork: Artwork,
  pub track_count: Option<u32>,
  pub duration_ms: Option<u64>,
}

pub(crate) struct Album {
  pub title: SharedString,
  pub artist: SharedString,
  pub artwork: Artwork,
}

pub(crate) struct Playing {
  pub track: Track,
  pub paused: bool,
  pub position_ms: Option<u64>,
  pub duration_ms: Option<u64>,
}

#[derive(Default)]
pub(crate) struct ModuleData {
  pub top_tracks: Data<TopTracks>,
  pub top_artists: Data<Vec<Artist>>,
  pub recent_tracks: Data<Vec<RecentTrack>>,
  pub pinned_playlists: Data<Vec<Playlist>>,
  pub saved_albums: Data<Vec<Album>>,
  pub now_playing: Data<Playing>,
}

pub(super) fn mock_data() -> ModuleData {
  let now = SystemTime::now();

  ModuleData {
    now_playing: Data::Ready(Playing {
      track: Track {
        title: "fak it".into(),
        artist: "gwenn".into(),
        artwork: None,
      },
      paused: false,
      position_ms: Some(44_000),
      duration_ms: Some(142_000),
    }),
    top_tracks: Data::Ready(TopTracks {
      tracks: vec![
        Track {
          title: "fak it".into(),
          artist: "gwenn".into(),
          artwork: None,
        },
        Track {
          title: "Afterglow".into(),
          artist: "Jane Remover".into(),
          artwork: None,
        },
        Track {
          title: "Glass Garden".into(),
          artist: "Sqwore".into(),
          artwork: None,
        },
        Track {
          title: "Peroxide".into(),
          artist: "Ecco2k".into(),
          artwork: None,
        },
      ],
      listened_ms: Some(18_420_000),
    }),
    top_artists: Data::Ready(vec![
      Artist {
        name: "gwenn".into(),
        artwork: None,
      },
      Artist {
        name: "Jane Remover".into(),
        artwork: None,
      },
      Artist {
        name: "Sqwore".into(),
        artwork: None,
      },
      Artist {
        name: "Ecco2k".into(),
        artwork: None,
      },
    ]),
    recent_tracks: Data::Ready(vec![
      RecentTrack {
        track: Track {
          title: "fak it".into(),
          artist: "gwenn".into(),
          artwork: None,
        },
        played_at: Some(now - Duration::from_secs(180)),
      },
      RecentTrack {
        track: Track {
          title: "Afterglow".into(),
          artist: "Jane Remover".into(),
          artwork: None,
        },
        played_at: Some(now - Duration::from_secs(900)),
      },
      RecentTrack {
        track: Track {
          title: "Glass Garden".into(),
          artist: "Sqwore".into(),
          artwork: None,
        },
        played_at: Some(now - Duration::from_secs(2400)),
      },
    ]),
    pinned_playlists: Data::Ready(vec![
      Playlist {
        title: "Night Drive".into(),
        artwork: None,
        track_count: Some(28),
        duration_ms: Some(5_640_000),
      },
      Playlist {
        title: "Pistachio Haze".into(),
        artwork: None,
        track_count: Some(19),
        duration_ms: Some(3_920_000),
      },
    ]),
    saved_albums: Data::Ready(vec![
      Album {
        title: "Census Designated".into(),
        artist: "Jane Remover".into(),
        artwork: None,
      },
      Album {
        title: "E".into(),
        artist: "Ecco2k".into(),
        artwork: None,
      },
    ]),
  }
}

impl ModuleData {
  fn unavailable(&self, kind: ModuleKind) -> bool {
    match kind {
      ModuleKind::TopTracks => matches!(self.top_tracks, Data::Unavailable),
      ModuleKind::TopArtists => matches!(self.top_artists, Data::Unavailable),
      ModuleKind::RecentTracks => matches!(self.recent_tracks, Data::Unavailable),
      ModuleKind::PinnedPlaylists => matches!(self.pinned_playlists, Data::Unavailable),
      ModuleKind::SavedAlbums => matches!(self.saved_albums, Data::Unavailable),
      ModuleKind::NowPlaying => matches!(self.now_playing, Data::Unavailable),
    }
  }
}

#[derive(Clone, Copy)]
struct Ink {
  primary: Rgba,
  secondary: Rgba,
  tertiary: Rgba,
  surface: Rgba,
  thumb: Rgba,
  fill: Rgba,
  chip: Rgba,
  line: Rgba,
  menu: Rgba,
}

impl Ink {
  fn new(appearance: WindowAppearance) -> Self {
    let c = window_colors(appearance);
    let dark = matches!(
      appearance,
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    );
    Self {
      primary: c.foreground,
      secondary: Rgba {
        a: if dark { 0.7 } else { 0.65 },
        ..c.foreground
      },
      tertiary: if dark {
        rgba(0xffffff73)
      } else {
        rgba(0x00000094)
      },
      surface: if dark {
        rgba(0xffffff0a)
      } else {
        rgb(0xffffff)
      },
      thumb: if dark {
        rgba(0xffffff2e)
      } else {
        rgba(0x0000001f)
      },
      fill: if dark {
        rgba(0xffffff12)
      } else {
        rgba(0x0000000d)
      },
      chip: if dark {
        rgba(0xffffff12)
      } else {
        rgba(0xf0f0f3e6)
      },
      line: c.line,
      menu: if dark { rgb(0x202023) } else { rgb(0xffffff) },
    }
  }

  fn heading(self) -> Rgba {
    Rgba {
      a: 0.8,
      ..self.primary
    }
  }
}

const GAP: f32 = 12.;
const RADIUS: f32 = 12.;
const THUMB_RADIUS: f32 = 8.;
const TRACK_LIMIT: usize = 5;
const TILE_LIMIT: usize = 4;
const HEADPHONE: &str = "profile/module-headphone.svg";

fn glyph(asset: &'static str, size: f32, ink: Rgba) -> gpui::Svg {
  svg().path(asset).size(px(size)).text_color(ink)
}
fn card(c: Ink) -> Div {
  div()
    .relative()
    .flex()
    .flex_col()
    .min_w_0()
    .gap(px(GAP))
    .p(px(12.))
    .rounded(px(RADIUS))
    .overflow_hidden()
    .bg(c.surface)
}
fn headline(text: SharedString, c: Ink) -> Div {
  div()
    .min_w_0()
    .truncate()
    .text_size(px(20.))
    .line_height(px(28.))
    .font_weight(FontWeight::SEMIBOLD)
    .text_color(c.heading())
    .child(text)
}
fn titled_card(
  title: &'static str,
  range: Option<ModuleRange>,
  action: Option<SharedString>,
  c: Ink,
) -> Div {
  card(c).child(
    div()
      .flex()
      .items_baseline()
      .justify_between()
      .gap(px(12.))
      .min_w_0()
      .child(
        div()
          .id(title)
          .role(Role::Heading)
          .aria_label(title)
          .flex()
          .items_baseline()
          .gap(px(8.))
          .min_w_0()
          .overflow_hidden()
          .child(headline(title.into(), c))
          .when_some(range, |head, range| {
            let label = match range {
              ModuleRange::Week => "Week",
              ModuleRange::Month => "Month",
              ModuleRange::All => "All time",
            };
            head.child(
              div()
                .flex_shrink_0()
                .text_size(px(14.))
                .line_height(px(20.))
                .font_weight(FontWeight::MEDIUM)
                .text_color(c.tertiary)
                .child(label),
            )
          }),
      )
      .children(action.map(|action| headline(action, c).flex_shrink_0())),
  )
}

fn cover(art: &Artwork, radius: Pixels, c: Ink) -> Div {
  div()
    .relative()
    .size_full()
    .overflow_hidden()
    .rounded(radius)
    .bg(c.thumb)
    .when_some(art.clone(), |node, image| {
      node.child(
        img(image)
          .size_full()
          .rounded(radius)
          .object_fit(gpui::ObjectFit::Cover),
      )
    })
}
fn track_title(track: &Track, weight: FontWeight, c: Ink) -> Div {
  div()
    .min_w_0()
    .truncate()
    .text_size(px(15.))
    .line_height(px(18.))
    .font_weight(weight)
    .text_color(c.primary)
    .child(track.title.clone())
}
fn track_artist(track: &Track, c: Ink) -> Div {
  div()
    .min_w_0()
    .truncate()
    .text_size(px(13.))
    .line_height(px(16.))
    .text_color(c.secondary)
    .child(track.artist.clone())
}
fn row(track: &Track, rank: Option<usize>, timestamp: Option<String>, c: Ink) -> Div {
  div()
    .flex()
    .items_center()
    .min_w_0()
    .gap(px(10.))
    .h(px(52.))
    .px(px(6.))
    .when_some(rank, |row, rank| {
      row.child(
        div()
          .w(px(14.))
          .flex_shrink_0()
          .text_center()
          .text_size(px(13.))
          .line_height(px(18.))
          .font_weight(FontWeight::MEDIUM)
          .text_color(if rank == 1 { c.primary } else { c.tertiary })
          .child(rank.to_string()),
      )
    })
    .child(
      div()
        .size(px(40.))
        .flex_shrink_0()
        .child(cover(&track.artwork, px(THUMB_RADIUS), c)),
    )
    .child(
      div()
        .flex_1()
        .min_w_0()
        .flex()
        .flex_col()
        .gap(px(2.))
        .child(track_title(track, FontWeight::MEDIUM, c))
        .child(track_artist(track, c)),
    )
    .when_some(timestamp, |row, stamp| {
      row.child(
        div()
          .flex_shrink_0()
          .truncate()
          .text_size(px(13.))
          .line_height(px(18.))
          .text_color(c.tertiary)
          .child(stamp),
      )
    })
}
fn track_list() -> Div {
  div()
    .flex()
    .flex_col()
    .gap(px(2.))
    .min_w_0()
    .mx(px(-6.))
    .mb(px(-6.))
}
fn top_tracks(data: &TopTracks, range: Option<ModuleRange>, c: Ink) -> Div {
  titled_card(
    "Top tracks",
    range,
    data.listened_ms.map(|ms| listened_time(ms).into()),
    c,
  )
  .child(
    track_list().children(
      data
        .tracks
        .iter()
        .take(TRACK_LIMIT)
        .enumerate()
        .map(|(i, track)| row(track, Some(i + 1), None, c)),
    ),
  )
}
fn recent(data: &[RecentTrack], now: SystemTime, c: Ink) -> Div {
  titled_card("Recent", None, None, c).child(track_list().children(
    data.iter().take(TRACK_LIMIT).map(|item| {
      let stamp = item
        .played_at
        .map(|at| elapsed_label(now.duration_since(at).unwrap_or_default().as_secs()));
      row(&item.track, None, stamp, c)
    }),
  ))
}
fn bubble(art: &Artwork, size: f32, c: Ink) -> Div {
  div()
    .size(px(size))
    .flex_shrink_0()
    .child(cover(art, px(size / 2.), c))
}

fn artists(data: &[Artist], range: Option<ModuleRange>, c: Ink) -> Div {
  let top = &data[..data.len().min(TRACK_LIMIT)];
  card(c)
    .child(
      div()
        .flex()
        .items_baseline()
        .gap(px(8.))
        .min_w_0()
        .child(headline("Top artists".into(), c))
        .when_some(range, |head, range| {
          head.child(
            div()
              .truncate()
              .text_size(px(14.))
              .line_height(px(20.))
              .font_weight(FontWeight::MEDIUM)
              .text_color(c.tertiary)
              .child(match range {
                ModuleRange::Week => "Week",
                ModuleRange::Month => "Month",
                ModuleRange::All => "All time",
              }),
          )
        }),
    )
    .child(
      div()
        .flex()
        .flex_wrap()
        .gap(px(6.))
        .children(top.iter().enumerate().map(|(i, artist)| {
          div()
            .flex()
            .items_center()
            .min_w_0()
            .gap(px(6.))
            .px(px(8.))
            .py(px(4.))
            .rounded(px(RADIUS))
            .bg(c.chip)
            .child(
              div()
                .flex_shrink_0()
                .text_size(px(18.))
                .line_height(px(24.))
                .text_color(c.primary)
                .child((i + 1).to_string()),
            )
            .child(bubble(&artist.artwork, 28., c))
            .child(
              div()
                .min_w_0()
                .truncate()
                .text_size(px(14.))
                .line_height(px(20.))
                .font_weight(FontWeight::MEDIUM)
                .text_color(c.primary)
                .child(artist.name.clone()),
            )
        })),
    )
}

fn playlist_meta(p: &Playlist) -> Option<String> {
  let count = p
    .track_count
    .map(|n| format!("{n} {}", if n == 1 { "track" } else { "tracks" }));
  let duration = p.duration_ms.map(|ms| {
    let minutes = ms / 60_000;
    if minutes >= 60 {
      format!("{} hr {} min", minutes / 60, minutes % 60)
    } else {
      format!("{minutes} min")
    }
  });
  match (count, duration) {
    (Some(count), Some(duration)) => Some(format!("{count} · {duration}")),
    (Some(meta), None) | (None, Some(meta)) => Some(meta),
    _ => None,
  }
}
fn playlists(data: &[Playlist], c: Ink) -> Div {
  let shown = data.len().min(TILE_LIMIT);
  card(c)
    .grid()
    .grid_cols(2)
    .p(px(8.))
    .children(data.iter().take(shown).enumerate().map(|(i, p)| {
      let wide = shown % 2 == 1 && i + 1 == shown;
      div()
        .relative()
        .min_w_0()
        .w_full()
        .rounded(px(THUMB_RADIUS))
        .overflow_hidden()
        .when(wide, |tile| tile.col_span(2))
        .aspect_ratio(if wide { 2. } else { 1. })
        .child(
          div()
            .absolute()
            .inset_0()
            .child(cover(&p.artwork, px(THUMB_RADIUS), c)),
        )
        .child(
          div()
            .absolute()
            .left_0()
            .right_0()
            .bottom_0()
            .rounded_b(px(THUMB_RADIUS))
            .bg(linear_gradient(
              180.,
              linear_color_stop(rgba(0x00000000), 0.),
              linear_color_stop(rgba(0x00000099), 1.),
            ))
            .pt(px(28.))
            .pb(px(10.))
            .px(px(10.))
            .flex()
            .flex_col()
            .gap(px(2.))
            .child(
              div()
                .truncate()
                .text_size(px(18.))
                .line_height(px(24.))
                .font_weight(FontWeight::MEDIUM)
                .text_color(rgb(0xffffff))
                .child(p.title.clone()),
            )
            .children(playlist_meta(p).map(|line| {
              div()
                .truncate()
                .text_size(px(13.))
                .line_height(px(18.))
                .font_weight(FontWeight::MEDIUM)
                .text_color(rgba(0xffffffb3))
                .child(line)
            })),
        )
        .child(
          div()
            .absolute()
            .top(px(4.))
            .left(px(4.))
            .size(px(32.))
            .rounded(px(THUMB_RADIUS))
            .bg(rgba(0x00000033))
            .flex()
            .items_center()
            .justify_center()
            .child(glyph("profile/module-pin.svg", 18., rgba(0xffffffe6))),
        )
    }))
}
fn albums(data: &[Album], c: Ink) -> Div {
  titled_card("Saved Releases", None, None, c).child(
    div()
      .grid()
      .grid_cols(4)
      .gap(px(8.))
      .children(data.iter().take(TILE_LIMIT).enumerate().map(|(i, a)| {
        div()
          .id(("profile-album", i))
          .aria_label(format!("{} — {}", a.title, a.artist))
          .min_w_0()
          .w_full()
          .aspect_ratio(1.)
          .child(cover(&a.artwork, px(THUMB_RADIUS), c))
      })),
  )
}
fn now_playing(data: &Playing, c: Ink) -> Div {
  let progress = data
    .position_ms
    .zip(data.duration_ms)
    .filter(|&(_, duration)| duration > 0)
    .map(|(position, duration)| (position.min(duration), duration));
  card(c).child(
    div()
      .flex()
      .items_center()
      .gap(px(12.))
      .min_w_0()
      .child(
        div()
          .size(px(64.))
          .flex_shrink_0()
          .opacity(if data.paused { 0.6 } else { 1. })
          .child(cover(&data.track.artwork, px(THUMB_RADIUS), c)),
      )
      .child(
        div()
          .flex_1()
          .min_w_0()
          .flex()
          .flex_col()
          .gap(px(2.))
          .child(
            div()
              .flex()
              .items_baseline()
              .gap(px(8.))
              .min_w_0()
              .child(track_title(&data.track, FontWeight::SEMIBOLD, c).flex_1())
              .child(
                div()
                  .flex_shrink_0()
                  .whitespace_nowrap()
                  .text_right()
                  .text_size(px(12.))
                  .line_height(px(16.))
                  .font_weight(FontWeight::MEDIUM)
                  .text_color(c.tertiary)
                  .child(if data.paused { "Paused" } else { "Now playing" }),
              ),
          )
          .child(track_artist(&data.track, c).font_weight(FontWeight::MEDIUM))
          .when_some(progress, |body, (position, duration)| {
            body.child(
              div()
                .mt(px(8.))
                .flex()
                .items_center()
                .gap(px(8.))
                .text_size(px(12.))
                .line_height(px(16.))
                .font_weight(FontWeight::MEDIUM)
                .text_color(c.tertiary)
                .child(div().w(px(36.)).flex_shrink_0().child(clock(position)))
                .child(
                  div()
                    .h(px(4.))
                    .flex_1()
                    .min_w_0()
                    .rounded_full()
                    .overflow_hidden()
                    .bg(c.thumb)
                    .child(
                      div()
                        .h_full()
                        .rounded_full()
                        .bg(c.heading())
                        .w(relative(position as f32 / duration as f32)),
                    ),
                )
                .child(
                  div()
                    .w(px(36.))
                    .flex_shrink_0()
                    .text_right()
                    .child(clock(duration)),
                ),
            )
          }),
      ),
  )
}
fn clock(ms: u64) -> String {
  let s = ms / 1000;
  format!("{}:{:02}", s / 60, s % 60)
}
fn listened_time(ms: u64) -> String {
  let mins = ms / 60_000;
  if mins >= 60 {
    format!("{}H {} Min", mins / 60, mins % 60)
  } else {
    format!("{mins} Min")
  }
}
fn elapsed_label(seconds: u64) -> String {
  let (n, unit) = if seconds < 3_600 {
    ((seconds / 60).max(1), "minute")
  } else if seconds < 86_400 {
    (seconds / 3600, "hour")
  } else {
    (seconds / 86_400, "day")
  };
  format!("{n} {unit}{}", if n == 1 { "" } else { "s" })
}

fn placeholder(kind: ModuleKind, unavailable: bool, c: Ink) -> Div {
  let (icon, title, hint) = match kind {
    ModuleKind::TopTracks => (
      "profile/module-music.svg",
      "No top tracks yet",
      "Listen to a few songs and your favourites show up here",
    ),
    ModuleKind::TopArtists => (
      "profile/module-mic.svg",
      "No top artists yet",
      "The artists you play most will gather here",
    ),
    ModuleKind::RecentTracks => (
      "profile/module-time.svg",
      "Nothing played yet",
      "Your latest tracks will show up here",
    ),
    ModuleKind::PinnedPlaylists => (
      "profile/module-playlist.svg",
      "No pinned playlists",
      "Pin up to four public playlists",
    ),
    ModuleKind::SavedAlbums => (
      "profile/module-album.svg",
      "No releases picked",
      "Pick up to four releases from your library",
    ),
    ModuleKind::NowPlaying => (
      HEADPHONE,
      "Now playing couldn’t load",
      "It fills in live while the app is open",
    ),
  };
  titled_card(module_title(kind), None, None, c).child(
    div()
      .flex()
      .items_center()
      .gap(px(12.))
      .py(px(4.))
      .min_w_0()
      .child(
        div()
          .size(px(48.))
          .flex_shrink_0()
          .rounded(px(THUMB_RADIUS))
          .bg(if unavailable { c.fill } else { c.thumb })
          .flex()
          .items_center()
          .justify_center()
          .child(glyph(
            if unavailable { HEADPHONE } else { icon },
            22.,
            if unavailable { c.tertiary } else { c.secondary },
          )),
      )
      .child(
        div()
          .flex_1()
          .min_w_0()
          .flex()
          .flex_col()
          .gap(px(2.))
          .child(
            div()
              .text_size(px(14.))
              .line_height(px(18.))
              .text_color(c.primary)
              .font_weight(FontWeight::SEMIBOLD)
              .child(if unavailable {
                "Couldn’t load this card right now."
              } else {
                title
              }),
          )
          // A placeholder without a live service must not claim a request timed out.
          .child(
            div()
              .text_size(px(12.))
              .line_height(px(15.))
              .text_color(c.tertiary)
              .child(if unavailable {
                "This source isn’t connected here yet."
              } else {
                hint
              }),
          ),
      ),
  )
}

fn module(
  data: &ModuleData,
  kind: ModuleKind,
  range: Option<ModuleRange>,
  local: bool,
  hidden: bool,
  now: SystemTime,
  c: Ink,
) -> Option<Div> {
  let item = match kind {
    ModuleKind::TopTracks => match &data.top_tracks {
      Data::Ready(v) if !v.tracks.is_empty() => Some(top_tracks(v, range, c)),
      _ => None,
    },
    ModuleKind::TopArtists => match &data.top_artists {
      Data::Ready(v) if !v.is_empty() => Some(artists(v, range, c)),
      _ => None,
    },
    ModuleKind::RecentTracks => match &data.recent_tracks {
      Data::Ready(v) if !v.is_empty() => Some(recent(v, now, c)),
      _ => None,
    },
    ModuleKind::PinnedPlaylists => match &data.pinned_playlists {
      Data::Ready(v) if !v.is_empty() => Some(playlists(v, c)),
      _ => None,
    },
    ModuleKind::SavedAlbums => match &data.saved_albums {
      Data::Ready(v) if !v.is_empty() => Some(albums(v, c)),
      _ => None,
    },
    ModuleKind::NowPlaying => match &data.now_playing {
      Data::Ready(v) => Some(now_playing(v, c)),
      _ if hidden && local => Some(
        card(c).child(
          div()
            .flex()
            .items_center()
            .gap(px(8.))
            .text_size(px(14.))
            .line_height(px(20.))
            .text_color(c.tertiary)
            .font_weight(FontWeight::MEDIUM)
            .child(glyph(HEADPHONE, 16., c.tertiary))
            .child("Nothing playing"),
        ),
      ),
      _ => return None,
    },
  };
  item.or_else(|| local.then(|| placeholder(kind, data.unavailable(kind), c)))
}

fn private_notice(c: Ink) -> Div {
  div()
    .flex()
    .flex_col()
    .items_center()
    .justify_center()
    .text_center()
    .gap(px(8.))
    .rounded(px(RADIUS))
    .px(px(24.))
    .py(px(40.))
    .bg(c.surface)
    .child(
      div()
        .size(px(44.))
        .rounded_full()
        .bg(c.fill)
        .flex()
        .items_center()
        .justify_center()
        .child(glyph("profile/module-lock.svg", 18., c.secondary)),
    )
    .child(
      div()
        .flex()
        .flex_col()
        .gap(px(2.))
        .child(
          div()
            .text_size(px(15.))
            .line_height(px(21.))
            .font_weight(FontWeight::SEMIBOLD)
            .text_color(c.primary)
            .child("Private profile"),
        )
        .child(
          div()
            .text_size(px(13.))
            .line_height(px(21.))
            .text_color(c.tertiary)
            .child("This user has hidden their profile content"),
        ),
    )
}

const MEASURED_TITLE: f32 = 172.;
type Change =
  fn(&mut super::editor::ProfileEditor, ModuleKind, &mut Context<super::editor::ProfileEditor>);

#[derive(Clone, Copy)]
struct ModuleDrag {
  editor: gpui::EntityId,
  kind: ModuleKind,
}
struct DragPreview {
  kind: ModuleKind,
  c: Ink,
}
impl Render for DragPreview {
  fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
    div()
      .w(px(150.))
      .p(px(12.))
      .rounded(px(RADIUS))
      .bg(self.c.menu)
      .border_1()
      .border_color(self.c.line)
      .shadow_lg()
      .text_size(px(14.))
      .text_color(self.c.primary)
      .child(module_title(self.kind))
  }
}

fn module_title(kind: ModuleKind) -> &'static str {
  match kind {
    ModuleKind::RecentTracks => "Recent",
    ModuleKind::SavedAlbums => "Saved Releases",
    _ => kind.label(),
  }
}

impl Profile {
  pub(super) fn modules(&self, width: Pixels, _window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = Ink::new(self.appearance);
    if self.private_content && !self.local {
      return private_notice(c);
    }
    let active = self.editor.as_ref().filter(|_| self.local);
    let editing = active.is_some();
    let layout = active.map_or(&self.draft.layout, |editor| editor.read(cx).layout());
    let owner = active.map(|editor| editor.entity_id());
    if layout
      .entries()
      .iter()
      .all(|entry| self.module_data.unavailable(entry.kind))
    {
      return div();
    }
    let columns = |shown| {
      let now = SystemTime::now();
      let mut count = 0;
      let children = layout
        .columns(shown)
        .into_iter()
        .enumerate()
        .map(|(column_index, column)| {
          let modules = column
            .into_iter()
            .filter_map(|entry| {
              let kind = entry.kind;
              let item = module(
                &self.module_data,
                kind,
                ((width - px(GAP)) / 2. >= px(214.)).then_some(entry.range),
                self.local,
                !shown,
                now,
                c,
              )?;
              count += 1;
              Some(
                div()
                  .min_w_0()
                  .id(("profile-module", kind as usize))
                  .opacity(if shown { 1. } else { 0.6 })
                  .when_some(owner, |item, editor| {
                    item
                      .on_drag(ModuleDrag { editor, kind }, move |drag, _, _, cx| {
                        cx.new(|_| DragPreview { kind: drag.kind, c })
                      })
                      .on_drop(cx.listener(move |view, drag: &ModuleDrag, _, cx| {
                        view.drop_module(*drag, column_index, shown, Some(kind), cx);
                      }))
                      .tab_index(0)
                      .aria_label(format!("{} options", kind.label()))
                      .on_mouse_down(
                        MouseButton::Right,
                        cx.listener(move |view, event: &gpui::MouseDownEvent, window, cx| {
                          window.prevent_default();
                          cx.stop_propagation();
                          view.module_menu = Some((kind, event.position));
                          cx.notify();
                        }),
                      )
                      .on_key_down(cx.listener(
                        move |view, event: &gpui::KeyDownEvent, window, cx| {
                          if event.keystroke.modifiers.shift && event.keystroke.key == "f10" {
                            view.module_menu = Some((kind, window.viewport_size().center()));
                          } else if event.keystroke.modifiers.alt {
                            let step = match event.keystroke.key.as_str() {
                              "up" => -1,
                              "down" => 1,
                              _ => return,
                            };
                            if let Some(editor) = &view.editor {
                              editor.update(cx, |editor, cx| editor.move_module(kind, step, cx));
                            }
                          } else {
                            return;
                          }
                          window.prevent_default();
                          cx.stop_propagation();
                          cx.notify();
                        },
                      ))
                  })
                  .child(item),
              )
            })
            .collect::<Vec<_>>();
          div()
            .id((
              "profile-module-column",
              column_index + if shown { 0 } else { 2 },
            ))
            .min_w_0()
            .flex()
            .flex_col()
            .gap(px(GAP))
            .children(modules)
            .when(editing, |column| {
              column
                .min_h(px(24.))
                .on_drop(cx.listener(move |view, drag: &ModuleDrag, _, cx| {
                  view.drop_module(*drag, column_index, shown, None, cx);
                }))
            })
        })
        .collect::<Vec<_>>();
      (
        count,
        div()
          .grid()
          .grid_cols(2)
          .gap(px(GAP))
          .items_start()
          .children(children),
      )
    };
    let (shown, cards) = if layout.visible().next().is_some() {
      columns(true)
    } else {
      (0, div())
    };
    let mut body = div().min_w_0().w_full().flex().flex_col().gap(px(20.));
    if shown > 0 {
      body = body.child(cards);
    } else if editing {
      body = body.child(
        div()
          .flex()
          .items_center()
          .justify_center()
          .text_center()
          .min_h(px(96.))
          .px(px(24.))
          .rounded(px(RADIUS))
          .border_1()
          .border_dashed()
          .border_color(c.line)
          .text_size(px(13.))
          .text_color(c.tertiary)
          .id("profile-shown-empty")
          .on_drop(cx.listener(|view, drag: &ModuleDrag, _, cx| {
            view.drop_module(*drag, 0, true, None, cx);
          }))
          .child("Drag a module up from Hidden to show it on your profile"),
      );
    }
    if editing {
      let (hidden, cards) = columns(false);
      body = body.child(
        div()
          .flex()
          .flex_col()
          .gap(px(GAP))
          .p(px(12.))
          .rounded(px(RADIUS))
          .border_1()
          .border_dashed()
          .border_color(c.line)
          .id("profile-hidden-zone")
          .on_drop(cx.listener(|view, drag: &ModuleDrag, _, cx| {
            view.drop_module(*drag, 0, false, None, cx);
          }))
          .child(
            div()
              .min_w_0()
              .flex()
              .justify_between()
              .items_baseline()
              .gap(px(12.))
              .child(
                div()
                  .flex()
                  .items_center()
                  .gap(px(8.))
                  .child(glyph("profile/module-hidden.svg", 20., c.heading()))
                  .child(headline("Hidden".into(), c)),
              )
              .child(
                div()
                  .text_size(px(15.))
                  .line_height(px(20.))
                  .text_color(c.tertiary)
                  .child("Only you can see these"),
              ),
          )
          .child(if hidden == 0 {
            div()
              .py(px(24.))
              .text_center()
              .text_size(px(13.))
              .line_height(px(18.))
              .text_color(c.tertiary)
              .child("Every module is on your profile")
          } else {
            cards
          }),
      );
    }
    body
  }

  fn drop_module(
    &mut self,
    drag: ModuleDrag,
    column: usize,
    visible: bool,
    target: Option<ModuleKind>,
    cx: &mut Context<Self>,
  ) {
    let Some(editor) = self
      .editor
      .as_ref()
      .filter(|editor| editor.entity_id() == drag.editor)
    else {
      return;
    };
    if target == Some(drag.kind) {
      return;
    }
    editor.update(cx, |editor, cx| {
      editor.move_module_to_column(drag.kind, column, visible, cx);
      if let Some(target) = target {
        let entries = editor.layout().columns(visible);
        let location = |kind| entries[column].iter().position(|entry| entry.kind == kind);
        if let (Some(from), Some(to)) = (location(drag.kind), location(target)) {
          // The drop inserts before the target in that column. The editor
          // owns the order and synchronously applies each bounded move.
          for _ in to..from {
            editor.move_module(drag.kind, -1, cx);
          }
        }
      }
    });
    self.module_menu = None;
    cx.notify();
  }

  pub(super) fn modules_overlay(
    &self,
    _window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Option<Div> {
    let (kind, origin) = self.module_menu?;
    let editor = self.editor.as_ref()?;
    let entry = editor
      .read(cx)
      .layout()
      .entries()
      .iter()
      .find(|entry| entry.kind == kind)?;
    let c = Ink::new(self.appearance);
    let mut menu = div()
      .id("profile-module-menu")
      .role(Role::Menu)
      .w(px(MEASURED_TITLE))
      .p(px(4.))
      .rounded(px(10.))
      .border_1()
      .border_color(c.line)
      .bg(c.menu)
      .shadow_lg()
      .occlude()
      .flex()
      .flex_col()
      .gap(px(2.))
      .on_mouse_down_out(cx.listener(|view, _: &gpui::MouseDownEvent, _, cx| {
        if view.module_menu.take().is_some() {
          cx.notify();
        }
      }));
    if kind.supports_range() {
      menu = menu.children(
        [ModuleRange::Week, ModuleRange::Month, ModuleRange::All]
          .into_iter()
          .map(|range| {
            let key = match range {
              ModuleRange::Week => "week",
              ModuleRange::Month => "month",
              ModuleRange::All => "all",
            };
            let active = entry.range == range;
            menu_item(key, range.label(), active, c).on_click(cx.listener(move |view, _, _, cx| {
              if let Some(editor) = &view.editor {
                editor.update(cx, |editor, cx| editor.set_module_range(kind, range, cx));
              }
              view.module_menu = None;
              cx.notify();
            }))
          }),
      );
    }
    let actions: [(&str, &str, Change); 3] = [
      (
        "visibility",
        if entry.visible {
          "Hide module"
        } else {
          "Show on profile"
        },
        |editor, kind, cx| editor.toggle_module(kind, cx),
      ),
      ("up", "Move up", |editor, kind, cx| {
        editor.move_module(kind, -1, cx)
      }),
      ("down", "Move down", |editor, kind, cx| {
        editor.move_module(kind, 1, cx)
      }),
    ];
    menu = menu.children(actions.into_iter().map(|(id, label, commit)| {
      menu_item(id, label, false, c).on_click(cx.listener(move |view, _, _, cx| {
        if let Some(editor) = &view.editor {
          editor.update(cx, |editor, cx| commit(editor, kind, cx));
        }
        view.module_menu = None;
        cx.notify();
      }))
    }));
    Some(
      div().absolute().inset_0().child(
        deferred(
          anchored()
            .position_mode(AnchoredPositionMode::Window)
            .position(point(origin.x, origin.y))
            .anchor(Anchor::TopLeft)
            .snap_to_window()
            .child(menu),
        )
        .priority(6),
      ),
    )
  }
}

fn menu_item(id: &'static str, label: &'static str, selected: bool, c: Ink) -> gpui::Stateful<Div> {
  div()
    .id(id)
    .role(Role::MenuItem)
    .aria_label(label)
    .tab_index(0)
    .cursor_pointer()
    .h(px(30.))
    .px(px(7.))
    .flex()
    .items_center()
    .gap(px(8.))
    .rounded(px(6.))
    .text_size(px(13.))
    .line_height(px(18.))
    .text_color(c.primary)
    .hover(move |item| item.bg(c.fill))
    .focus_visible(move |item| item.bg(c.fill))
    .child(div().size(px(14.)).flex_shrink_0().when(selected, |icon| {
      icon.child(glyph("profile/module-check.svg", 14., c.primary))
    }))
    .child(label)
}

/// Same offline fixture as the Electron baseline, including cover dimensions/colors.
#[cfg(test)]
pub(super) fn fixture() -> ModuleData {
  use std::time::{Duration, UNIX_EPOCH};
  let bitmap = image::RgbaImage::from_fn(128, 128, |x, y| {
    let (x, y) = (
      f32::from(x as u16) + 0.5 - 64.,
      f32::from(y as u16) + 0.5 - 64.,
    );
    let blend = (44.5 - x.hypot(y)).clamp(0., 1.);
    let channel = |base: f32, dot: f32| ((1. - blend) * base + blend * dot).round() as u8;
    image::Rgba([
      channel(38., 168.),
      channel(35., 139.),
      channel(75., 235.),
      255,
    ])
  });
  let art = Some(Arc::new(RenderImage::new([image::Frame::new(bitmap)])));
  let track = |title: &str| Track {
    title: title.to_owned().into(),
    artist: "Liner Fixtures".into(),
    artwork: art.clone(),
  };
  let series = ["Test Signal 1", "Test Signal 2", "Test Signal 3"];
  ModuleData {
    top_tracks: Data::Ready(TopTracks {
      tracks: series.into_iter().map(track).collect(),
      listened_ms: Some(448_000),
    }),
    top_artists: Data::Ready(vec![Artist {
      name: "Liner Fixtures".into(),
      artwork: art.clone(),
    }]),
    recent_tracks: Data::Ready(
      series
        .into_iter()
        .map(|title| RecentTrack {
          track: track(title),
          played_at: Some(UNIX_EPOCH + Duration::from_secs(1_704_067_200)),
        })
        .collect(),
    ),
    pinned_playlists: Data::Ready(vec![Playlist {
      title: "Desk Mix".into(),
      artwork: art.clone(),
      track_count: Some(1),
      duration_ms: Some(180_000),
    }]),
    saved_albums: Data::Ready(vec![Album {
      title: "Test Album".into(),
      artist: "Liner Fixtures".into(),
      artwork: art.clone(),
    }]),
    // Visitors' fixtures have no realtime presence, matching Electron. The
    // owner fixture attaches a synthetic playing item separately.
    now_playing: Data::Empty,
  }
}

#[cfg(test)]
pub(super) fn playing_fixture() -> ModuleData {
  let mut data = fixture();
  let art = match &data.top_tracks {
    Data::Ready(top) => top.tracks[0].artwork.clone(),
    _ => None,
  };
  data.now_playing = Data::Ready(Playing {
    track: Track {
      title: "Test Signal".into(),
      artist: "Liner Fixtures".into(),
      artwork: art,
    },
    paused: true,
    position_ms: Some(40_000),
    duration_ms: Some(180_000),
  });
  data
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::time::UNIX_EPOCH;

  #[test]
  fn visibility_matches_main_for_idle_now_playing_and_empty_public_modules() {
    let c = Ink::new(WindowAppearance::Dark);
    let no_data = ModuleData::default();
    let seen = |data: &ModuleData, kind, local, hidden| {
      module(
        data,
        kind,
        Some(ModuleRange::Month),
        local,
        hidden,
        UNIX_EPOCH,
        c,
      )
      .is_some()
    };
    assert!(!seen(&no_data, ModuleKind::NowPlaying, true, false));
    assert!(seen(&no_data, ModuleKind::NowPlaying, true, true));
    assert!(!seen(&no_data, ModuleKind::TopTracks, false, false));
    assert!(seen(&no_data, ModuleKind::TopTracks, true, true));
    assert!(seen(
      &playing_fixture(),
      ModuleKind::NowPlaying,
      true,
      false
    ));
  }
  #[test]
  fn listening_and_history_copy_matches_main() {
    assert_eq!(listened_time(448_000), "7 Min");
    assert_eq!(listened_time(3_660_000), "1H 1 Min");
    assert_eq!(elapsed_label(0), "1 minute");
    assert_eq!(elapsed_label(3_661), "1 hour");
    assert_eq!(clock(40_000), "0:40");
  }
}

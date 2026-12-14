//! Native Home feed presentation. The desktop GPUI build does not provide a
//! catalog, signed-in playback history, or a recommendation feed yet.
use std::{
  rc::Rc,
  sync::Arc,
  time::{Duration, Instant},
};

use gpui::{
  App, Div, Entity, FontWeight, MouseButton, ObjectFit, Pixels, RenderImage, Rgba, Role,
  ScrollHandle, SharedString, Window, div, img, linear_color_stop, linear_gradient, prelude::*, px,
  relative, rgb, rgba, svg,
};
use gpui_base::motion::transition;

use crate::shared::{
  motion::{ControlMotion, smooth},
  ui::PageContext,
};

const GUTTER: f32 = 24.;
const POSTER: f32 = 175.;

pub(crate) type Activate = Rc<dyn Fn(&mut Window, &mut App)>;

#[derive(Clone, Default)]
pub(crate) enum Feed {
  /// No configured source: leave the local My Wave surface accessible.
  #[default]
  Unavailable,
  #[allow(
    dead_code,
    reason = "a connected Home provider is not part of this port"
  )]
  Loading,
  #[allow(
    dead_code,
    reason = "a connected Home provider is not part of this port"
  )]
  Ready(Rc<Sections>),
  #[allow(
    dead_code,
    reason = "a connected Home provider is not part of this port"
  )]
  Failed(Option<Activate>),
}

#[derive(Clone, Default)]
pub(crate) struct Sections {
  pub mixes: Vec<Mix>,
  pub mixes_pending: bool,
  pub popular_albums: Vec<Card>,
  pub listening_now: Vec<Card>,
  pub recently_played: Vec<Card>,
  pub popular_tracks: Vec<Card>,
  pub most_saved: Vec<Card>,
  pub retry: Option<Activate>,
}

#[derive(Clone)]
pub(crate) struct Card {
  pub id: SharedString,
  pub title: SharedString,
  pub subtitle: SharedString,
  pub art: Option<Arc<RenderImage>>,
  pub explicit: bool,
  pub duration_ms: Option<u64>,
  /// Actions are supplied only for entities the current app can actually open/play.
  pub activate: Option<Activate>,
}

#[derive(Clone)]
pub(crate) struct Mix {
  pub card: Card,
  /// Precomputed dithered cover and source-derived tint; no media IO during paint.
  pub cover: Option<super::mix_art::Cover>,
  pub tint: Rgba,
  pub mark: Rgba,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Lane {
  Mixes,
  PopularAlbums,
  ListeningNow,
  RecentlyPlayed,
  PopularTracks,
  MostSaved,
}

impl Lane {
  const ORDER: [Self; 6] = [
    Self::Mixes,
    Self::PopularAlbums,
    Self::ListeningNow,
    Self::RecentlyPlayed,
    Self::PopularTracks,
    Self::MostSaved,
  ];

  fn title(self) -> &'static str {
    match self {
      Self::Mixes => "Your Mixes",
      Self::PopularAlbums => "Top Albums",
      Self::ListeningNow => "Listening right now",
      Self::RecentlyPlayed => "Jump back in",
      Self::PopularTracks => "Most listened of all time",
      Self::MostSaved => "Most saved",
    }
  }

  fn cards(self, sections: &Sections) -> &[Card] {
    match self {
      Self::Mixes => &[],
      Self::PopularAlbums => &sections.popular_albums,
      Self::ListeningNow => &sections.listening_now,
      Self::RecentlyPlayed => &sections.recently_played,
      Self::PopularTracks => &sections.popular_tracks,
      Self::MostSaved => &sections.most_saved,
    }
  }

  fn available(self, sections: &Sections) -> bool {
    if self == Self::Mixes {
      sections.mixes_pending || !sections.mixes.is_empty()
    } else {
      !self.cards(sections).is_empty()
    }
  }

  fn gap(self, s: &Sections) -> f32 {
    let mixes = Self::Mixes.available(s);
    match self {
      Self::Mixes => 22.,
      Self::PopularAlbums if !mixes => 14.,
      Self::ListeningNow if !mixes && s.popular_albums.is_empty() => 14.,
      _ => 22.,
    }
  }
}

pub(super) enum Layout<'a> {
  Offline,
  Skeleton,
  Empty(Option<&'a Activate>),
  Populated(&'a Sections),
}

impl Feed {
  pub(super) fn layout(&self) -> Layout<'_> {
    match self {
      Self::Unavailable => Layout::Offline,
      Self::Loading => Layout::Skeleton,
      Self::Failed(retry) => Layout::Empty(retry.as_ref()),
      Self::Ready(s) if Lane::ORDER.iter().any(|lane| lane.available(s)) => Layout::Populated(s),
      Self::Ready(s) => Layout::Empty(s.retry.as_ref()),
    }
  }
}

#[derive(Clone, Copy)]
struct Colors {
  primary: Rgba,
  secondary: Rgba,
  tertiary: Rgba,
  panel: Rgba,
  fill: Rgba,
  hover: Rgba,
  accent: Rgba,
}

impl Colors {
  fn from(context: PageContext) -> Self {
    if context.dark() {
      Self {
        primary: rgb(0xffffff),
        secondary: rgba(0xffffffb3),
        tertiary: rgba(0xffffff73),
        panel: rgb(0x1a1a1a),
        fill: rgba(0xffffff14),
        hover: rgba(0xffffff29),
        accent: context.accent.text,
      }
    } else {
      Self {
        primary: rgb(0x18181b),
        secondary: rgba(0x000000a6),
        tertiary: rgba(0x00000073),
        panel: rgb(0xdedee3),
        fill: rgba(0x00000014),
        hover: rgba(0x00000024),
        accent: context.accent.text,
      }
    }
  }
}

fn label(title: &'static str, large: bool, colors: Colors) -> gpui::Stateful<Div> {
  let (lead, rest) = title.split_once(' ').unwrap_or((title, ""));
  let size = if large { 34. } else { 30. };
  div()
    .id(title)
    .role(Role::Heading)
    .aria_level(2)
    .px(px(GUTTER))
    .font_family("Roboto Flex Home Lead")
    .text_size(px(size))
    .line_height(px(size))
    .flex()
    .items_baseline()
    .child(div().text_color(colors.primary).child(format!("{lead} ")))
    .when(!rest.is_empty(), |row| {
      row.child(
        div()
          .font_family("Roboto Flex Home Accent")
          .text_color(colors.accent)
          .child(rest),
      )
    })
}

// Keep the original backing chip. The wide, solid E is its own mask so
// the font baseline and side bearings can't move it inside the chip.
const EXPLICIT_GLYPH: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 13 13"><path d="M3.75 3.225H9.25V4.475H5V5.875H9.25V7.125H5V8.525H9.25V9.775H3.75Z"/></svg>"#;

fn explicit_badge(colors: Colors) -> gpui::Stateful<Div> {
  div()
    .id("explicit-content")
    .role(Role::Image)
    .aria_label("Explicit")
    .flex_shrink_0()
    .size(px(13.))
    .rounded(px(2.))
    .bg(colors.fill)
    .flex()
    .items_center()
    .justify_center()
    .child(
      svg()
        .data(EXPLICIT_GLYPH)
        .size(px(13.))
        .text_color(colors.secondary),
    )
}

fn flow_card(
  card: &Card,
  body: Div,
  interactive: bool,
  colors: Colors,
  drag: Option<Entity<Carousel>>,
  window: &mut Window,
  cx: &mut App,
) -> Div {
  let action = card.activate.clone().filter(|_| interactive);
  let title = card.title.clone();
  div().flex_shrink_0().child(
    body
      .id(card.id.clone())
      .when_some(action, |button, activate| {
        button
          .role(Role::Button)
          .aria_label(title)
          .tab_index(0)
          .cursor_pointer()
          .hover(move |style| style.bg(colors.fill))
          .press_motion(window, cx)
          .on_click(move |event, window, cx| {
            let dragged = matches!(event, gpui::ClickEvent::Mouse(_))
              && drag.as_ref().is_some_and(|handle| handle.read(cx).dragged);
            if !dragged {
              activate(window, cx);
            }
          })
      }),
  )
}

fn art(image: Option<Arc<RenderImage>>, size: f32, background: Rgba) -> Div {
  div()
    .size(px(size))
    .rounded(px(8.))
    .overflow_hidden()
    .flex_shrink_0()
    .bg(background)
    .when_some(image, |cover, source| {
      cover.child(
        img(source)
          .size_full()
          .rounded(px(8.))
          .object_fit(ObjectFit::Cover),
      )
    })
}

fn poster_body(card: &Card, cover: Div, colors: Colors) -> Div {
  div()
    .w(px(POSTER))
    .min_w_0()
    .flex()
    .flex_col()
    .gap(px(8.))
    // Main's zero-sized context-menu anchor still occupies one 24px line.
    // Keep that measured pacing without showing a menu with no real actions.
    .pb(px(24.))
    .child(cover)
    .child(
      div()
        .flex()
        .flex_col()
        .min_w_0()
        .child(
          div()
            .truncate()
            .text_size(px(14.))
            .line_height(px(21.))
            .font_weight(FontWeight::MEDIUM)
            .text_color(colors.primary)
            .child(card.title.clone()),
        )
        .child(
          div()
            .flex()
            .items_center()
            .min_w_0()
            .gap(px(6.))
            .when(card.explicit, |row| row.child(explicit_badge(colors)))
            .child(
              div()
                .min_w_0()
                .truncate()
                .text_size(px(13.))
                .line_height(px(19.5))
                .text_color(colors.tertiary)
                .child(card.subtitle.clone()),
            ),
        ),
    )
}

fn mix_number(title: &str, index: usize) -> String {
  let number: String = title
    .chars()
    .skip_while(|c| !c.is_ascii_digit())
    .take_while(char::is_ascii_digit)
    .collect();
  if number.is_empty() {
    (index + 1).to_string()
  } else {
    number
  }
}

fn tracked_mix_text(text: &str, tracking: f32) -> Div {
  // GPUI doesn't expose letter-spacing. The fixed MIX label and ASCII
  // digits use separate glyph boxes, each with the CSS trailing spacing.
  div().flex().children(
    text
      .chars()
      .map(|glyph| div().mr(px(tracking)).child(glyph.to_string())),
  )
}

fn mix_art(mix: &Mix, index: usize, scale_factor: f32) -> Div {
  // GPUI measures the 45° ramp across one side of the square; CSS
  // measures across its diagonal, so expand the stop span by √2.
  const OVERHANG: f32 = (std::f32::consts::SQRT_2 - 1.) / 2.;
  let cover = if let Some(prepared) = &mix.cover {
    // The bitmap already includes the object-cover crop and CSS gradient.
    // Fill the snapped content box as Canvas does. At fractional scale,
    // a one-device-pixel width/height difference must not crop it twice.
    art(None, POSTER, rgb(0x0b0b0b)).child(
      img(prepared.at_scale(scale_factor))
        .size_full()
        .rounded(px(8.))
        .object_fit(ObjectFit::Fill),
    )
  } else {
    art(mix.card.art.clone(), POSTER, rgb(0x0b0b0b))
  };
  cover
    .relative()
    .when(mix.cover.is_none(), |art| {
      art.child(
        div()
          .absolute()
          .inset_0()
          .rounded(px(8.))
          .bg(linear_gradient(
            45.,
            linear_color_stop(mix.tint, -OVERHANG),
            linear_color_stop(rgba(0x00000033), 1. + OVERHANG),
          )),
      )
    })
    .child(
      svg()
        .path("brand/liner-mark.svg")
        .absolute()
        .top(px(12.))
        .left(px(12.))
        .w(px(22.))
        .h(px(17.))
        .text_color(mix.mark),
    )
    .child(
      div()
        .absolute()
        .bottom(px(8.))
        .left(px(10.))
        .font_family("Roboto Flex Mix Label")
        .font_weight(FontWeight(649.))
        .text_size(px(44.))
        .line_height(px(35.2))
        .text_color(rgb(0xffffff))
        .child(tracked_mix_text("MIX", -1.76)),
    )
    .child(
      div()
        .absolute()
        .bottom(px(8.))
        .right(px(10.))
        .font_family("Roboto Flex Mix Number")
        .font_weight(FontWeight(523.))
        .text_size(px(46.))
        .line_height(px(36.8))
        .text_color(rgb(0xffffff))
        .child(tracked_mix_text(&mix_number(&mix.card.title, index), -0.92)),
    )
}

const CAROUSEL_GLIDE: Duration = Duration::from_millis(420);

#[derive(Default)]
struct Carousel {
  scroll: ScrollHandle,
  started: Option<(Pixels, Pixels)>,
  last_sample: Option<(Pixels, Instant)>,
  velocity_x: f32,
  glide: Option<(f32, f32, Instant)>,
  dragged: bool,
}

impl Carousel {
  fn begin(&mut self, x: Pixels) {
    self.glide = None;
    self.started = Some((x, self.scroll.offset().x));
    self.last_sample = Some((x, Instant::now()));
    self.velocity_x = 0.;
    self.dragged = false;
  }

  fn move_to(&mut self, x: Pixels) -> bool {
    let Some((origin, start)) = self.started else {
      return false;
    };
    let delta = x - origin;
    if self.scroll.max_offset().x <= px(0.) || (!self.dragged && delta.abs() <= px(5.)) {
      return false;
    }
    let now = Instant::now();
    if let Some((prev_x, prev_at)) = self.last_sample {
      let dt = now.duration_since(prev_at).as_secs_f32();
      if dt > 0.08 {
        self.velocity_x = 0.;
      } else if dt > 0.001 {
        let inst = f32::from(x - prev_x) / dt;
        self.velocity_x = self.velocity_x * 0.55 + inst * 0.45;
      }
    }
    self.last_sample = Some((x, now));
    self.dragged = true;
    let mut offset = self.scroll.offset();
    offset.x = (start + delta).clamp(-self.scroll.max_offset().x, px(0.));
    self.scroll.set_offset(offset);
    true
  }

  fn release(&mut self) -> bool {
    let was_dragged = self.dragged;
    self.started = None;
    self.last_sample = None;
    let max_x = f32::from(self.scroll.max_offset().x);
    if !was_dragged || max_x <= 0. || self.velocity_x.abs() < 40. {
      self.velocity_x = 0.;
      return false;
    }
    let current = f32::from(self.scroll.offset().x);
    let target = (current + self.velocity_x * 0.28).clamp(-max_x, 0.);
    self.velocity_x = 0.;
    if (target - current).abs() < 1. {
      return false;
    }
    self.glide = Some((current, target, Instant::now()));
    true
  }

  fn sample(&mut self, window: &Window) {
    let Some((from, to, started)) = self.glide else {
      return;
    };
    let max_x = f32::from(self.scroll.max_offset().x);
    if max_x <= 0. {
      self.glide = None;
      return;
    }
    let t = (started.elapsed().as_secs_f32() / CAROUSEL_GLIDE.as_secs_f32()).clamp(0., 1.);
    let eased = 1. - (1. - t).powi(3);
    let mut offset = self.scroll.offset();
    offset.x = px((from + (to - from) * eased).clamp(-max_x, 0.));
    self.scroll.set_offset(offset);
    if t < 1. {
      window.request_animation_frame();
    } else {
      self.glide = None;
    }
  }
}

fn horizontal(
  title: &'static str,
  gap: f32,
  active: bool,
  window: &mut Window,
  cx: &mut App,
) -> (gpui::Stateful<Div>, Entity<Carousel>) {
  let state = window.use_keyed_state(format!("home-carousel-state-{title}"), cx, |_, _| {
    Carousel::default()
  });
  state.update(cx, |state, _| state.sample(window));
  let dragging = state.read(cx).started.is_some();
  let scroll = state.read(cx).scroll.clone();
  let press = state.clone();
  let motion = state.clone();
  let end = state.clone();
  let cancel = state.clone();
  let row = div()
    .id(format!("home-carousel-{title}"))
    .w_full()
    .min_w_0()
    .flex()
    .gap(px(28.))
    .mt(px(gap))
    .px(px(GUTTER))
    .pb(px(2.))
    .overflow_hidden()
    .track_scroll(&scroll)
    .when(active, |row| {
      row
        .cursor(if dragging {
          gpui::CursorStyle::ClosedHand
        } else {
          gpui::CursorStyle::OpenHand
        })
        .on_mouse_down(MouseButton::Left, move |event, _, cx| {
          press.update(cx, |state, _| state.begin(event.position.x));
        })
        .on_mouse_move(move |event, _, cx| {
          if event.dragging() {
            motion.update(cx, |state, cx| {
              if state.move_to(event.position.x) {
                cx.notify();
              }
            });
          }
        })
        .on_mouse_up(MouseButton::Left, move |_, _, cx| {
          end.update(cx, |state, cx| {
            if state.release() {
              cx.notify();
            }
          });
        })
        .on_mouse_up_out(MouseButton::Left, move |_, _, cx| {
          cancel.update(cx, |state, cx| {
            if state.release() {
              cx.notify();
            }
          });
        })
    });
  (row, state)
}

fn duration(ms: u64) -> String {
  let seconds = ms / 1000;
  format!("{}:{:02}", seconds / 60, seconds % 60)
}

fn track_row(
  card: &Card,
  colors: Colors,
  interactive: bool,
  window: &mut Window,
  cx: &mut App,
) -> Div {
  flow_card(
    card,
    div()
      .w_full()
      .min_w_0()
      .h(px(64.))
      .p(px(8.))
      .rounded(px(8.))
      .flex()
      .items_center()
      .justify_between()
      .gap(px(16.))
      .child(
        div()
          .flex()
          .items_center()
          .min_w_0()
          .gap(px(16.))
          .child(art(card.art.clone(), 48., colors.panel))
          .child(
            div()
              .flex()
              .flex_col()
              .min_w_0()
              .gap(px(2.))
              .child(
                div()
                  .truncate()
                  .text_size(px(16.))
                  .line_height(px(19.2))
                  .text_color(colors.primary)
                  .child(card.title.clone()),
              )
              .child(
                div()
                  .flex()
                  .items_center()
                  .min_w_0()
                  .gap(px(6.))
                  .when(card.explicit, |row| row.child(explicit_badge(colors)))
                  .child(
                    div()
                      .min_w_0()
                      .truncate()
                      .text_size(px(15.))
                      .line_height(px(18.))
                      .text_color(colors.tertiary)
                      .child(card.subtitle.clone()),
                  ),
              ),
          ),
      )
      .when_some(card.duration_ms.filter(|ms| *ms > 0), |row, ms| {
        row.child(
          div()
            .flex_shrink_0()
            .text_size(px(14.))
            .line_height(px(20.))
            .text_color(colors.tertiary)
            .child(duration(ms)),
        )
      }),
    interactive,
    colors,
    None,
    window,
    cx,
  )
}

pub(super) fn lanes(
  s: &Sections,
  context: PageContext,
  active: bool,
  window: &mut Window,
  cx: &mut App,
) -> Div {
  let colors = Colors::from(context);
  let mut root = div().w_full().min_w_0().flex().flex_col();
  for lane in Lane::ORDER {
    if !lane.available(s) {
      continue;
    }
    let heading = lane.title();
    let section = if lane == Lane::Mixes && s.mixes_pending {
      placeholder(0., 190., 36., true, colors)
    } else {
      let row = match lane {
        Lane::Mixes => {
          let (row, drag) = horizontal(heading, 22., active, window, cx);
          row
            .children(s.mixes.iter().enumerate().map(|(i, m)| {
              flow_card(
                &m.card,
                poster_body(&m.card, mix_art(m, i, window.scale_factor()), colors),
                active,
                colors,
                Some(drag.clone()),
                window,
                cx,
              )
            }))
            .into_any_element()
        }
        Lane::ListeningNow => {
          let mut cols = div().flex().gap(px(8.)).mx(px(16.)).mt(px(12.)).pb(px(8.));
          for chunk in lane.cards(s).iter().take(9).collect::<Vec<_>>().chunks(3) {
            let mut column = div().flex_1().min_w_0().flex().flex_col().min_h(px(192.));
            for card in chunk {
              column = column.child(track_row(card, colors, active, window, cx));
            }
            cols = cols.child(column);
          }
          cols.into_any_element()
        }
        _ => {
          let (row, drag) = horizontal(heading, 12., active, window, cx);
          row
            .children(lane.cards(s).iter().map(|card| {
              flow_card(
                card,
                poster_body(card, art(card.art.clone(), POSTER, colors.fill), colors),
                active,
                colors,
                Some(drag.clone()),
                window,
                cx,
              )
            }))
            .into_any_element()
        }
      };
      div()
        .w_full()
        .min_w_0()
        .flex()
        .flex_col()
        .mt(px(lane.gap(s)))
        .child(label(heading, lane == Lane::Mixes, colors))
        .child(row)
    };
    root = root.child(section);
  }
  root
}

fn placeholder(top: f32, title_w: f32, title_h: f32, mixes: bool, c: Colors) -> Div {
  const TITLE: [f32; 7] = [0.78, 0.88, 0.68, 0.82, 0.72, 0.85, 0.64];
  const SUB: [f32; 7] = [0.52, 0.44, 0.60, 0.48, 0.56, 0.40, 0.50];
  div()
    .mt(px(top))
    .flex()
    .flex_col()
    .min_w_0()
    .child(
      div()
        .flex()
        .items_center()
        .gap(px(12.))
        .px(px(GUTTER))
        .when(mixes, |heading| {
          heading.child(div().size(px(32.)).rounded(px(10.)).bg(c.fill))
        })
        .child(
          div()
            .w(px(title_w))
            .h(px(title_h))
            .rounded(px(5.))
            .bg(c.fill),
        ),
    )
    .child(
      div()
        .mt(px(12.))
        .px(px(GUTTER))
        .pb(px(2.))
        .flex()
        .gap(px(28.))
        .overflow_hidden()
        .children((0..7).map(|i| {
          div()
            .w(px(POSTER))
            .flex_shrink_0()
            .flex()
            .flex_col()
            .child(art(None, POSTER, c.fill))
            .child(
              div()
                .mt(px(8.))
                .flex()
                .flex_col()
                .gap(px(6.))
                .child(
                  div()
                    .w(relative(TITLE[i]))
                    .h(px(14.))
                    .rounded(px(4.))
                    .bg(c.fill),
                )
                .child(
                  div()
                    .w(relative(SUB[i]))
                    .h(px(12.))
                    .rounded(px(4.))
                    .bg(c.fill),
                ),
            )
        })),
    )
}

pub(super) fn skeleton(
  context: PageContext,
  visible: bool,
  window: &mut Window,
  cx: &mut App,
) -> Div {
  let c = Colors::from(context);
  let p = transition(
    "home-feed-skeleton",
    if visible { 1. } else { 0. },
    smooth(Duration::from_millis(300)),
    window,
    cx,
  );
  let root = div()
    .absolute()
    .inset_0()
    .pt(px(10.))
    .overflow_hidden()
    .opacity(p);
  if p <= 0. {
    return root;
  }
  root
    .child(placeholder(0., 190., 36., true, c))
    .child(placeholder(22., 170., 24., false, c))
    .child(placeholder(22., 210., 24., false, c))
}

pub(super) fn offline(context: PageContext) -> Div {
  let c = Colors::from(context);
  div()
    .px(px(GUTTER))
    .mt(px(28.))
    .text_size(px(13.))
    .line_height(px(18.))
    .text_color(c.secondary)
    .child("The Home feed isn’t available in this build.")
}

pub(super) fn empty(
  retry: Option<&Activate>,
  context: PageContext,
  active: bool,
  window: &mut Window,
  cx: &mut App,
) -> Div {
  let c = Colors::from(context);
  let retry = retry.cloned().filter(|_| active);
  let h = window.viewport_size().height * 0.60;
  div()
    .min_h(h)
    .w_full()
    .px(px(GUTTER))
    .flex()
    .flex_col()
    .items_center()
    .justify_center()
    .gap(px(6.))
    .text_center()
    .child(
      div()
        .text_color(c.primary)
        .text_size(px(15.))
        .font_weight(FontWeight::SEMIBOLD)
        .child("Couldn’t load your home feed"),
    )
    .child(
      div()
        .text_color(c.secondary)
        .text_size(px(13.))
        .child(if retry.is_some() {
          "Check your connection and try again."
        } else {
          "No listings are available right now."
        }),
    )
    .when_some(retry, |panel, retry| {
      panel.child(
        div()
          .id("home-feed-retry")
          .role(Role::Button)
          .tab_index(0)
          .cursor_pointer()
          .mt(px(10.))
          .h(px(36.))
          .px(px(16.))
          .rounded(px(10.))
          .bg(c.fill)
          .hover(move |s| s.bg(c.hover))
          .flex()
          .items_center()
          .text_color(c.primary)
          .text_size(px(13.))
          .press_motion(window, cx)
          .child("Try again")
          .on_click(move |_, window, cx| retry(window, cx)),
      )
    })
}

pub(super) fn mock_feed() -> Feed {
  let card = |id: &'static str,
              title: &'static str,
              subtitle: &'static str,
              explicit: bool,
              duration_ms: Option<u64>| Card {
    id: id.into(),
    title: title.into(),
    subtitle: subtitle.into(),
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
      cover: super::mix_art::dither(&image::DynamicImage::ImageRgba8(img), tint),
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

#[cfg(test)]
mod tests {
  use super::*;
  fn card() -> Card {
    Card {
      id: "x".into(),
      title: "One".into(),
      subtitle: "Artist".into(),
      art: None,
      explicit: false,
      duration_ms: None,
      activate: None,
    }
  }

  #[test]
  fn matches_main_order_and_conditional_spacing() {
    let mut s = Sections::default();
    assert!(matches!(
      Feed::Ready(Rc::new(s.clone())).layout(),
      Layout::Empty(None)
    ));
    assert_eq!(Lane::PopularAlbums.gap(&s), 14.);
    assert_eq!(Lane::ListeningNow.gap(&s), 14.);
    s.popular_albums.push(card());
    assert_eq!(Lane::ListeningNow.gap(&s), 22.);
    s.mixes_pending = true;
    assert_eq!(Lane::PopularAlbums.gap(&s), 22.);
    assert_eq!(
      Lane::ORDER
        .iter()
        .filter(|lane| lane.available(&s))
        .copied()
        .collect::<Vec<_>>(),
      [Lane::Mixes, Lane::PopularAlbums]
    );
    assert!(matches!(
      Feed::Ready(Rc::new(s)).layout(),
      Layout::Populated(_)
    ));
    assert!(matches!(Feed::Unavailable.layout(), Layout::Offline));
    assert!(matches!(Feed::Loading.layout(), Layout::Skeleton));
    assert!(matches!(Feed::Failed(None).layout(), Layout::Empty(None)));
  }

  #[test]
  fn formats_content_without_manufacturing_ranks_or_durations() {
    assert_eq!(duration(184_999), "3:04");
    assert_eq!(mix_number("Mix 10", 1), "10");
    assert_eq!(mix_number("Mix", 1), "2");
  }
}

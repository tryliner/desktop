mod api;
mod card;
mod carousel;
mod mock;
mod model;

use std::time::Duration;

use gpui::{App, Div, FontWeight, Rgba, Role, Window, div, prelude::*, px, relative, rgb, rgba};
use gpui_base::motion::transition;

use crate::shared::{
  motion::{ControlMotion, smooth},
  ui::PageContext,
};

use card::{art, flow_card, mix_art, poster_body, track_row};
use carousel::horizontal;
use model::Lane;

pub(super) use api::{apply, apply_cover, cover};
pub(super) use mock::mock_feed;
pub(super) use model::Layout;
pub(crate) use model::{Activate, Card, Feed, Mix, Sections};

const GUTTER: f32 = 24.;
const POSTER: f32 = 175.;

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
    .child("Home is offline.")
}

pub(super) fn empty(
  retry: Option<&Activate>,
  context: PageContext,
  active: bool,
  window: &mut Window,
  cx: &mut App,
) -> Div {
  let c = Colors::from(context);
  let failed = retry.is_some();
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
        .child(if failed {
          "Couldn’t load your home feed"
        } else {
          "Nothing here yet"
        }),
    )
    .child(
      div()
        .text_color(c.secondary)
        .text_size(px(13.))
        .child(if failed {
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

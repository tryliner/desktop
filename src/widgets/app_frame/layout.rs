use std::rc::Rc;

use gpui::{AnyView, Div, Rgba, Window, div, prelude::*, px, svg};

use super::trace::FrameTrace;
use crate::features::desktop_window::{WindowControls, drag_region};

const FRAME_INSET: f32 = 6.;
const SIDEBAR_WIDTH: f32 = 56.;
const HEADER_HEIGHT: f32 = 28.;
const COLUMN_GAP: f32 = 4.;
const MINI_PLAYER_HEIGHT: f32 = 66.;
const PANEL_RADIUS: f32 = 14.;

pub(super) fn layout(
  page: AnyView,
  controls: &WindowControls,
  window: &Window,
  panel: Rgba,
  foreground: Rgba,
  trace: Option<&Rc<FrameTrace>>,
) -> Div {
  let sidebar = region(
    div().w(px(SIDEBAR_WIDTH)).h_full().flex_shrink_0(),
    trace,
    "sidebar",
  )
  .flex()
  .justify_center()
  .pt(px(11.))
  .child(
    svg()
      .path("brand/liner-mark.svg")
      .text_color(foreground)
      .w(px(34.))
      .h(px(26.)),
  );

  let header = region(
    div().h(px(HEADER_HEIGHT)).w_full().flex_shrink_0(),
    trace,
    "header",
  )
  .flex()
  .justify_end()
  .when(controls.uses_custom_titlebar(window), |header| {
    header
      .child(drag_region(window))
      .child(controls.render(window, foreground))
  });

  let content = region(
    div()
      .flex_1()
      .min_h_0()
      .rounded(px(PANEL_RADIUS))
      .bg(panel)
      .overflow_hidden(),
    trace,
    "content",
  )
  .child(page);
  let mini_player = region(
    div()
      .h(px(MINI_PLAYER_HEIGHT))
      .flex_shrink_0()
      .rounded(px(PANEL_RADIUS))
      .bg(panel),
    trace,
    "miniPlayer",
  );

  div()
    .size_full()
    .flex()
    .gap(px(FRAME_INSET))
    .p(px(FRAME_INSET))
    .child(sidebar)
    .child(
      div()
        .flex_1()
        .min_w_0()
        .h_full()
        .flex()
        .flex_col()
        .gap(px(COLUMN_GAP))
        .child(header)
        .child(content)
        .child(mini_player),
    )
}

fn region(element: Div, trace: Option<&Rc<FrameTrace>>, name: &'static str) -> Div {
  element.relative().when_some(trace, |element, trace| {
    element.child(FrameTrace::probe(trace, name))
  })
}

use gpui::{AnyElement, Div, div, prelude::*, px};

use crate::shared::ui::{PageContext, window_colors};

use super::HEIGHT;
const SIDE: f32 = super::track::WIDTH;
const RADIUS: f32 = 14.;

pub(super) fn surface(
  page: PageContext,
  track: AnyElement,
  transport: AnyElement,
  timeline: AnyElement,
  trailing: AnyElement,
) -> Div {
  div()
    .relative()
    .w_full()
    .h(px(HEIGHT))
    .flex_shrink_0()
    .rounded(px(RADIUS))
    .overflow_hidden()
    .bg(window_colors(page.appearance).panel)
    .flex()
    .child(div().w(px(SIDE)).h_full().flex_shrink_0().child(track))
    .child(
      div()
        .flex_1()
        .min_w_0()
        .h_full()
        .flex()
        .flex_col()
        .items_center()
        .justify_center()
        .gap(px(2.))
        .px(px(16.))
        .child(transport)
        .child(div().w_full().max_w(px(460.)).child(timeline)),
    )
    .child(
      div()
        .w(px(SIDE))
        .h_full()
        .flex_shrink_0()
        .flex()
        .items_center()
        .justify_end()
        .pl(px(10.))
        .pr(px(12.))
        .child(trailing),
    )
}

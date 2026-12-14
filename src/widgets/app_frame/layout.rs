use std::{rc::Rc, time::Duration};

use gpui::{Animation, AnimationExt, AnyElement, App, Div, Entity, Window, div, prelude::*, px};
use gpui_base::animation::cubic_bezier;

use super::{navigation, trace::FrameTrace};
use crate::{
  features::{
    desktop_window::{WindowControls, drag_region},
    navigation::{Destination, Navigation},
  },
  shared::ui::{FRAME_INSET, SIDEBAR_WIDTH, WindowColors},
};

const HEADER_HEIGHT: f32 = 28.;
const COLUMN_GAP: f32 = 4.;
const MINI_PLAYER_HEIGHT: f32 = 66.;
const PANEL_RADIUS: f32 = 14.;
const PAGE_ENTER_DURATION: Duration = Duration::from_millis(150);

pub(super) type PageRenderer = dyn Fn(Destination, f32) -> AnyElement;

pub(super) struct FrameLayout<'a> {
  pub page: Rc<PageRenderer>,
  pub controls: &'a WindowControls,
  pub navigation: &'a Entity<Navigation>,
  pub colors: &'a WindowColors,
  pub trace: Option<&'a Rc<FrameTrace>>,
}

impl FrameLayout<'_> {
  pub fn render(self, window: &Window, cx: &App) -> Div {
    let sidebar = region(
      div().w(px(SIDEBAR_WIDTH)).h_full().flex_shrink_0(),
      self.trace,
      "sidebar",
    )
    .child(navigation::sidebar(self.navigation, self.colors, cx));

    let custom_titlebar = self.controls.uses_custom_titlebar(window);
    let header = region(
      div().h(px(HEADER_HEIGHT)).w_full().flex_shrink_0(),
      self.trace,
      "header",
    )
    .flex()
    .items_center()
    .justify_between()
    .when(custom_titlebar, |header| header.child(drag_region(window)))
    .child(navigation::history(self.navigation, self.colors, cx))
    .when(custom_titlebar, |header| {
      header.child(self.controls.render(window, self.colors.foreground))
    });

    let render_page = self.page;
    let navigation = self.navigation.read(cx);
    let revision = navigation.page_revision();
    let destination = navigation.destination();
    let page = div().absolute().inset_0();
    let content = region(
      div()
        .flex_1()
        .min_h_0()
        .rounded(px(PANEL_RADIUS))
        .bg(self.colors.panel)
        .overflow_hidden(),
      self.trace,
      "content",
    )
    .map(|content| {
      if self.trace.is_some() || revision == 0 || cx.reduce_motion() {
        content.child(page.child(render_page(destination, 0.)))
      } else {
        let ease = cubic_bezier(0.25, 0.1, 0.25, 1.);
        content.child(page.with_animation(
          ("page-enter", revision),
          Animation::new(PAGE_ENTER_DURATION).with_easing(ease),
          move |page, progress| {
            page
              .opacity(0.68 + 0.32 * progress)
              .child(render_page(destination, 1. - progress))
          },
        ))
      }
    });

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
          .when_some(self.trace, |column, trace| {
            column.child(region(
              div()
                .h(px(MINI_PLAYER_HEIGHT))
                .flex_shrink_0()
                .rounded(px(PANEL_RADIUS))
                .bg(self.colors.panel),
              Some(trace),
              "miniPlayer",
            ))
          }),
      )
  }
}

fn region(element: Div, trace: Option<&Rc<FrameTrace>>, name: &'static str) -> Div {
  element.relative().when_some(trace, |element, trace| {
    element.child(FrameTrace::probe(trace, name))
  })
}

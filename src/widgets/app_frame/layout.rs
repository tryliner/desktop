use std::{rc::Rc, time::Duration};

use gpui::{
  Animation, AnimationExt, AnyElement, App, Div, Entity, Window, div, linear_color_stop,
  linear_gradient, prelude::*, px,
};
use gpui_base::animation::cubic_bezier;

use super::{navigation, trace::FrameTrace};
use crate::{
  features::{
    desktop_window::{WindowControls, drag_region},
    navigation::Navigation,
  },
  shared::ui::{FRAME_INSET, SIDEBAR_WIDTH, WindowColors},
};

const HEADER_HEIGHT: f32 = 28.;
const COLUMN_GAP: f32 = 4.;
const MINI_PLAYER_HEIGHT: f32 = 66.;
const PANEL_RADIUS: f32 = 14.;
const PAGE_ENTER_DURATION: Duration = Duration::from_millis(160);

pub(super) struct FrameLayout<'a> {
  pub page: AnyElement,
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

    let page = div()
      .absolute()
      .left_0()
      .top_0()
      .size_full()
      .child(self.page);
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
      let navigation = self.navigation.read(cx);
      let revision = navigation.page_revision();
      if self.trace.is_some() || revision == 0 || cx.reduce_motion() {
        content.child(page)
      } else {
        let returning = navigation.is_returning();
        let direction = if returning { -1. } else { 1. };
        let settle = cubic_bezier(0.25, 0.72, 0.45, 1.);
        let highlight = self.colors.hover;
        content.child(page.with_animation(
          ("page-enter", revision),
          Animation::new(PAGE_ENTER_DURATION),
          move |page, time| {
            let remaining = 1. - settle(time);
            let offset = 24. * remaining;
            let fade = (time / 0.60).min(1.);
            page
              .left(px(direction * offset))
              .opacity(1. - 0.55 * (1. - fade).powi(2))
              .when(time < 1., |page| {
                let edge = div()
                  .absolute()
                  .top_0()
                  .bottom_0()
                  .w(px(offset))
                  .opacity(remaining)
                  .bg(linear_gradient(
                    if returning { 270. } else { 90. },
                    linear_color_stop(highlight, 0.),
                    linear_color_stop(gpui::transparent_black(), 1.),
                  ));
                page.child(if returning {
                  edge.right_0()
                } else {
                  edge.left_0()
                })
              })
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

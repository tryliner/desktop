use std::rc::Rc;

use gpui::{
  AnimationExt, AnyElement, App, Div, Entity, SpringAnimation, SpringConfig, Window, div,
  prelude::*, px,
};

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
const PAGE_ENTER_SPRING: SpringConfig = SpringConfig::new(240., 29., 0.85);

pub(super) struct FrameLayout<'a> {
  pub page: AnyElement,
  pub page_revision: usize,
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
      if self.trace.is_some() {
        content.child(page)
      } else {
        let enter = SpringAnimation::new(PAGE_ENTER_SPRING).to(1.).from(0.);
        content.child(page.with_spring(
          ("page-enter", self.page_revision),
          enter,
          |page, progress| {
            let progress = progress.clamp(0., 1.);
            page
              .top(px(12. * (1. - progress)))
              .opacity((progress / 0.90).min(1.))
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

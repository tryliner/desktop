use std::rc::Rc;

use gpui::{App, Div, Entity, Window, div, prelude::*, px};

use super::{
  mini_player, navigation, overlay_anchor::OverlayAnchors, profile::Profile, trace::FrameTrace,
};
use crate::{
  features::{
    desktop_window::{WindowControls, drag_region},
    navigation::Navigation,
  },
  shared::ui::{FRAME_INSET, SIDEBAR_WIDTH, WindowColors},
};

const HEADER_HEIGHT: f32 = 28.;
const COLUMN_GAP: f32 = 4.;
const PANEL_RADIUS: f32 = 14.;

pub(super) struct FrameLayout<'a> {
  pub pages: Div,
  pub mini_player: Option<mini_player::MiniPlayer>,
  pub show_cached: bool,
  pub anchors: &'a OverlayAnchors,
  pub controls: &'a WindowControls,
  pub navigation: &'a Entity<Navigation>,
  pub profile: &'a Entity<Profile>,
  pub accent: super::settings::Accent,
  pub appearance: gpui::WindowAppearance,
  pub disk: Option<super::reveal::Disk>,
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
    .child(navigation::sidebar(
      self.navigation,
      self.profile,
      self.colors,
      self.disk,
      (self.accent, self.appearance),
      self.anchors,
      self.show_cached,
      cx,
    ));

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
    .child(navigation::history(
      self.navigation,
      self.colors,
      self.disk,
      cx,
    ))
    .when(custom_titlebar, |header| {
      header.child(
        self
          .controls
          .render(window, self.colors.foreground, |asset, enabled| {
            let alpha = if enabled { 0.7 } else { 0.25 };
            super::reveal::wave_svg(
              self.disk,
              asset,
              gpui::Rgba {
                a: alpha,
                ..self.colors.foreground
              },
              |a| gpui::Rgba {
                a: alpha,
                ..crate::shared::ui::window_colors(a).foreground
              },
            )
          }),
      )
    });

    let content = region(
      div()
        .flex_1()
        .min_h_0()
        .rounded(px(PANEL_RADIUS))
        .bg(self.colors.panel)
        .when_some(self.disk, |panel, d| {
          d.paint(panel, |a| crate::shared::ui::window_colors(a).panel)
        })
        .overflow_hidden(),
      self.trace,
      "content",
    )
    .child(self.pages);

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
          .when(self.mini_player.is_none(), |column| {
            column.when_some(self.trace, |column, trace| {
              column.child(region(
                div()
                  .h(px(mini_player::HEIGHT))
                  .flex_shrink_0()
                  .rounded(px(PANEL_RADIUS))
                  .bg(self.colors.panel),
                Some(trace),
                "miniPlayer",
              ))
            })
          })
          .children(
            self
              .mini_player
              .map(|mini| region(div().flex_shrink_0().child(mini), self.trace, "miniPlayer")),
          ),
      )
  }
}

fn region(element: Div, trace: Option<&Rc<FrameTrace>>, name: &'static str) -> Div {
  element.relative().when_some(trace, |element, trace| {
    element.child(FrameTrace::probe(trace, name))
  })
}

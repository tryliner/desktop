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
  pub queue: Option<(f32, Div)>,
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

    let width =
      (f32::from(window.viewport_size().width) - SIDEBAR_WIDTH - 3. * FRAME_INSET).max(0.);
    // Keep the page at its original width. Only the clip edge follows the spring.
    let travel = (super::queue::WIDTH + FRAME_INSET).min(width);
    let shift = self
      .queue
      .as_ref()
      .map_or(0., |(progress, _)| progress * travel);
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
    .child(self.pages.when(self.queue.is_some(), |pages| {
      pages.right(gpui::auto()).w(px(width))
    }));
    let content = if let Some((_, drawer)) = self.queue {
      div()
        .relative()
        .flex_1()
        .min_h_0()
        .overflow_hidden()
        .child(content.absolute().inset_0().right(px(shift)))
        .child(
          drawer
            .absolute()
            .top_0()
            .left(px(width - shift + FRAME_INSET))
            .w(px((travel - FRAME_INSET).max(0.)))
            .h_full(),
        )
    } else {
      content
    };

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

pub(super) fn on_page(
  position: gpui::Point<gpui::Pixels>,
  viewport: gpui::Size<gpui::Pixels>,
  player: bool,
) -> bool {
  let bottom = FRAME_INSET
    + if player {
      mini_player::HEIGHT + COLUMN_GAP
    } else {
      0.
    };
  position.x >= px(SIDEBAR_WIDTH + 2. * FRAME_INSET)
    && position.y >= px(FRAME_INSET + HEADER_HEIGHT + COLUMN_GAP)
    && position.y < viewport.height - px(bottom)
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn outside_click_ignores_chrome_and_player() {
    let hits = |x, y, player| {
      on_page(
        gpui::point(px(x), px(y)),
        gpui::size(px(1200.), px(780.)),
        player,
      )
    };
    assert!(hits(250., 125., true));
    assert!(!hits(40., 95., true));
    assert!(!hits(680., 25., true));
    assert!(!hits(1017., 741., true));
    assert!(hits(1017., 741., false));
  }
}

use std::time::Duration;

use gpui::{
  Context, Div, FontWeight, Rgba, Role, Stateful, Task, TimedTransformation, Transformation,
  Window, div, prelude::*, px, rgb, svg,
};
use gpui_base::motion::Easing;

use super::Settings;
use crate::shared::motion::{ControlMotion, color_transition};

const VERSION: &str = env!("CARGO_PKG_VERSION");
const UPDATE: &str = "Check for updates";
const LINKS: [(&str, &str); 4] = [
  ("Channel", "settings/about-telegram.svg"),
  ("Discord", "settings/about-discord.svg"),
  ("GitHub", "settings/about-github.svg"),
  ("Website", "settings/about-world-2.svg"),
];

#[derive(Default)]
pub(super) struct AboutState {
  hovered: Option<&'static str>,
  checking: Option<Task<()>>,
}

pub(super) fn matches_query(query: &str) -> bool {
  [
    "liner",
    "modern desktop music streaming player with syllable-synced lyrics",
    "updates & build",
    "production release · electron 44 · react 19",
  ]
  .iter()
  .any(|text| text.contains(query))
}

impl Settings {
  // Preview only: reset the spinner without invoking an updater or claiming a result.
  fn preview_check(&mut self, cx: &mut Context<Self>) {
    if self.about_state.checking.is_some() {
      return;
    }
    self.about_state.checking = Some(cx.spawn(async move |view, cx| {
      cx.background_executor().timer(Duration::from_secs(2)).await;
      let _ = view.update(cx, |view, cx| {
        view.about_state.checking = None;
        cx.notify();
      });
    }));
    cx.notify();
  }

  fn about_button(
    &self,
    label: &'static str,
    icon: &'static str,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Stateful<Div> {
    let c = self.colors;
    let update = label == UPDATE;
    let checking = update && self.about_state.checking.is_some();
    let hover = !checking && self.about_state.hovered == Some(label);
    let fill = match (update, hover) {
      (true, true) => c.primary,
      (true, false) => Rgba {
        a: 0.85,
        ..c.primary
      },
      (false, true) => c.hover,
      (false, false) => c.fill,
    };
    let bg = color_transition(
      ("about-button", label),
      fill,
      Duration::from_millis(150),
      Easing::EaseOut,
      window,
      cx,
    );
    let fg = if update {
      rgb(if c.dark { 0x0a0a0a } else { 0xf5f5f7 })
    } else {
      c.primary
    };
    let text = if checking { "Checking…" } else { label };
    div()
      .id(icon)
      .when(!self.passive_body, |element| element.role(Role::Button))
      .when(!self.passive_body, |element| element.aria_label(text))
      .flex()
      .items_center()
      .flex_shrink_0()
      .h(px(if update { 42. } else { 38. }))
      .px(px(if update { 18. } else { 14. }))
      .gap(px(if update { 10. } else { 8. }))
      .rounded(px(12.))
      .bg(bg)
      .text_color(fg)
      .text_size(px(if update { 15. } else { 14. }))
      .font_weight(FontWeight::MEDIUM)
      .when(checking, |button| button.opacity(0.7))
      .when(!checking, |button| {
        button.when(!self.passive_body, |element| element.cursor_pointer())
      })
      .when(!self.passive_body, |element| {
        element.on_hover(cx.listener(move |view, on: &bool, _, cx| {
          if *on {
            view.about_state.hovered = Some(label);
          } else if view.about_state.hovered == Some(label) {
            view.about_state.hovered = None;
          }
          cx.notify();
        }))
      })
      .when(update && !checking, |button| {
        button
          .when(!self.passive_body, |element| element.tab_index(0))
          .when(!self.passive_body, |element| {
            element.press_motion(window, cx)
          })
          .when(!self.passive_body, |element| {
            element.on_click(cx.listener(|view, _, _, cx| view.preview_check(cx)))
          })
      })
      .child(if checking && !cx.reduce_motion() {
        // Keep the already-running native spinner uninterrupted. Theme controls
        // live on Appearance, so this state does not overlap a normal click.
        div().size(px(18.)).child(
          svg()
            .path(icon)
            .size_full()
            .text_color(fg)
            .with_timed_transformation(TimedTransformation::rotation(
              Duration::from_secs(1),
              Transformation::default(),
            )),
        )
      } else {
        super::super::reveal::wave_svg(self.disk, icon, fg, |appearance| {
          let palette = super::Palette::new(appearance, self.accent);
          if update {
            rgb(if palette.dark { 0x0a0a0a } else { 0xf5f5f7 })
          } else {
            palette.primary
          }
        })
        .size(px(if update { 18. } else { 17. }))
      })
      .child(text)
  }

  pub(super) fn about(&self, query: &str, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    if !matches_query(query) {
      return div()
        .px(px(20.))
        .pt(px(2.))
        .text_color(c.muted)
        .child("No results found");
    }

    let header = div()
      .flex()
      .justify_between()
      .items_start()
      .child(
        div()
          .flex()
          .flex_col()
          .items_start()
          .gap(px(8.))
          .child(
            super::super::reveal::wave_svg(
              self.disk,
              "brand/liner-mark.svg",
              c.primary,
              |appearance| super::Palette::new(appearance, self.accent).primary,
            )
            .w(px(34. * 45. / 35.))
            .h(px(34.)),
          )
          .child(
            div()
              .font_family("Montserrat")
              .font_weight(FontWeight::BOLD)
              .text_size(px(22.))
              .line_height(px(22.))
              .child("Liner"),
          ),
      )
      .child(
        div()
          .flex()
          .items_center()
          .h(px(34.))
          .gap(px(8.))
          .rounded_full()
          .bg(c.hover)
          .px(px(14.))
          .text_size(px(14.))
          .font_weight(FontWeight::SEMIBOLD)
          .child(div().size(px(8.)).rounded_full().bg(rgb(0x34d399)))
          .child(format!("v{VERSION}")),
      );

    let mut links = div()
      .mt(px(18.))
      .flex()
      .flex_wrap()
      .items_center()
      .gap(px(8.))
      .w_full();
    for (label, icon) in LINKS {
      links = links.child(self.about_button(label, icon, window, cx));
    }
    let footer = div()
      .flex()
      .flex_col()
      .items_start()
      .gap(px(10.))
      .pt(px(40.))
      .child(
        div()
          .text_size(px(13.))
          .line_height(px(19.5))
          .text_color(c.secondary)
          .child(format!("Client {VERSION}")),
      )
      .child(self.about_button(UPDATE, "settings/about-refresh-1.svg", window, cx))
      .child(links);

    let card = div()
      .relative()
      .flex()
      .flex_col()
      .justify_between()
      .min_h(px(340.))
      .w_full()
      .overflow_hidden()
      .rounded(px(20.))
      .p(px(28.))
      .bg(Rgba {
        a: if c.dark { 0.04 } else { 0.03 },
        ..rgb(if c.dark { 0xffffff } else { 0 })
      })
      .text_color(c.primary)
      .child(
        svg()
          .path("settings/about-backdrop.svg")
          .absolute()
          .top_0()
          .left_0()
          .size_full()
          .text_color(Rgba {
            a: 0.02,
            ..c.primary
          }),
      )
      .child(header)
      .child(footer);

    div().flex_1().min_h_0().child(
      div()
        .id("about-scroll")
        .size_full()
        .map(|list| self.bind_body_scroll(list, cx.entity_id()))
        .px(px(20.))
        .pt(px(2.))
        .pb(px(20.))
        .child(card),
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn about_matches_tagline_and_build_metadata() {
    for q in ["", "liner", "syllable", "updates", "production release"] {
      assert!(matches_query(q));
    }
    assert!(!matches_query("cache"));
  }
}

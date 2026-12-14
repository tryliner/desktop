//! YouTube settings preview. Switches are view state only; no account or service is connected.
use std::time::Duration;

use gpui::{Context, Div, FontWeight, Rgba, Role, Window, div, prelude::*, px, rgb, svg};
use gpui_base::motion::Easing;

use super::Settings;
use crate::shared::motion::color_transition;

struct Row {
  section: &'static str,
  title: &'static str,
  description: &'static str,
  icon: &'static str,
  default_on: bool,
}

const ROWS: [Row; 4] = [
  Row {
    section: "Playback",
    title: "Play through your account",
    description: "Request YouTube audio with your signed-in account so streams are not blocked.",
    icon: "settings/youtube-play-circle.svg",
    default_on: true,
  },
  Row {
    section: "Playback",
    title: "Ask to sign in",
    description: "Show the sign-in card when YouTube blocks playback instead of skipping the track.",
    icon: "settings/youtube-user-question.svg",
    default_on: true,
  },
  Row {
    section: "Playback",
    title: "Sync library",
    description: "Show playlists from your YouTube account in the library next to Liner playlists.",
    icon: "settings/youtube-playlist-2.svg",
    default_on: true,
  },
  Row {
    section: "Account",
    title: "Sign out with Liner",
    description: "Also sign out of YouTube when you sign out of your Liner account.",
    icon: "settings/youtube-exit.svg",
    default_on: false,
  },
];

impl Row {
  fn matches(&self, query: &str) -> bool {
    query.is_empty()
      || self.title.to_ascii_lowercase().contains(query)
      || self.description.to_ascii_lowercase().contains(query)
  }
}

pub(super) fn matches_query(query: &str) -> bool {
  "sign in to your youtube account to prevent playback errors.".contains(query)
    || ROWS.iter().any(|row| row.matches(query))
}

pub(super) struct YoutubeUi {
  checked: [bool; ROWS.len()],
}

impl Default for YoutubeUi {
  fn default() -> Self {
    Self {
      checked: ROWS.map(|row| row.default_on),
    }
  }
}

impl Settings {
  fn youtube_account(&self, window: &mut Window, cx: &mut Context<Self>) -> Div {
    const SIGN_IN: &str = "youtube-sign-in";
    let c = self.colors;
    let bg = color_transition(
      (SIGN_IN, "bg"),
      Rgba {
        a: if self.hovered_pill == Some(SIGN_IN) {
          1.
        } else {
          0.85
        },
        ..c.primary
      },
      Duration::from_millis(150),
      Easing::EaseOut,
      window,
      cx,
    );
    div()
      .flex()
      .items_center()
      .flex_shrink_0()
      .gap(px(12.))
      .pl(px(10.))
      .pr(px(12.))
      .py(px(10.))
      .bg(c.fill)
      .rounded(px(12.))
      .child(
        div()
          .size(px(40.))
          .flex_shrink_0()
          .flex()
          .items_center()
          .justify_center()
          .bg(c.fill)
          .rounded(px(8.))
          .child(
            svg()
              .path("settings/youtube.svg")
              .size(px(18.))
              .text_color(c.muted),
          ),
      )
      .child(
        div()
          .flex_1()
          .min_w_0()
          .flex()
          .flex_col()
          .gap(px(2.))
          .child(
            div()
              .truncate()
              .text_size(px(14.))
              .line_height(px(20.))
              .font_weight(FontWeight::SEMIBOLD)
              .child("Not signed in"),
          )
          .child(
            div()
              .truncate()
              .text_size(px(12.))
              .line_height(px(18.))
              .text_color(c.muted)
              .child("Sign in to keep YouTube playback working"),
          ),
      )
      .child(
        div()
          .id(SIGN_IN)
          .when(!self.passive_body, |element| element.role(Role::Button))
          .when(!self.passive_body, |element| element.aria_label("Sign in"))
          .when(!self.passive_body, |element| {
            element.aria_description("Preview only. YouTube sign-in is unavailable.")
          })
          .flex_shrink_0()
          .h(px(30.))
          .px(px(14.))
          .rounded_full()
          .flex()
          .items_center()
          .justify_center()
          .font_weight(FontWeight::MEDIUM)
          .bg(bg)
          .text_color(rgb(if c.dark { 0x0a0a0a } else { 0xf5f5f7 }))
          .when(!self.passive_body, |element| {
            element.on_hover(cx.listener(|view, over: &bool, _, cx| {
              if *over {
                view.hovered_pill = Some(SIGN_IN);
              } else if view.hovered_pill == Some(SIGN_IN) {
                view.hovered_pill = None;
              }
              cx.notify();
            }))
          })
          .child("Sign in"),
      )
  }

  pub(super) fn youtube(&self, query: &str, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let mut list = div()
      .flex()
      .flex_col()
      .w_full()
      .gap(px(28.))
      .px(px(20.))
      .pt(px(2.))
      .pb(px(20.))
      .when(query.is_empty(), |list| {
        list.child(self.youtube_account(window, cx))
      });

    for section in ["Playback", "Account"] {
      let mut rows = Vec::new();
      for (index, row) in ROWS.iter().enumerate() {
        if row.section != section || !row.matches(query) {
          continue;
        }
        let switch = self.setting_switch(
          row.title,
          self.youtube_ui.checked[index],
          true,
          window,
          cx,
          move |view, cx| {
            view.user_interacted = true;
            view.youtube_ui.checked[index] ^= true;
            cx.notify();
          },
        );
        rows.push(self.setting_row(
          row.title,
          row.description.into(),
          Some(row.icon),
          switch,
          window,
          cx,
        ));
      }
      if !rows.is_empty() {
        list = list.child(
          div()
            .flex()
            .flex_col()
            .flex_shrink_0()
            .gap(px(8.))
            .child(
              div()
                .px(px(2.))
                .text_size(px(14.))
                .line_height(px(20.))
                .font_weight(FontWeight::SEMIBOLD)
                .child(section),
            )
            .child(
              div()
                .flex()
                .flex_col()
                .py(px(4.))
                .bg(c.fill)
                .rounded(px(12.))
                .children(rows),
            ),
        );
      }
    }
    div().flex_1().min_h_0().child(
      div()
        .id("youtube-scroll")
        .size_full()
        .map(|list| self.bind_body_scroll(list, cx.entity_id()))
        .child(list),
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn signed_out_switches_keep_electron_defaults_and_order() {
    assert_eq!(YoutubeUi::default().checked, [true, true, true, false]);
    assert_eq!(
      ROWS.map(|r| r.section),
      ["Playback", "Playback", "Playback", "Account"]
    );
  }

  #[test]
  fn search_matches_displayed_titles_and_descriptions() {
    assert!(matches_query("playback errors"));
    assert!(!matches_query("discord"));
    for (query, expected) in [
      ("", vec![0, 1, 2, 3]),
      ("ask to sign in", vec![1]),
      ("skipping the track", vec![1]),
      ("playlists", vec![2]),
      ("sign out", vec![3]),
    ] {
      let indices: Vec<_> = ROWS
        .iter()
        .enumerate()
        .filter_map(|(i, row)| row.matches(query).then_some(i))
        .collect();
      assert_eq!(indices, expected);
    }
  }
}

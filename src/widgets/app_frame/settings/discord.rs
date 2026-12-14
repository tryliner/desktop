//! Local preview only. Nothing here contacts Discord or persists preferences.
use gpui::{Context, Div, FontWeight, Window, div, prelude::*, px, svg};

use super::Settings;

const ACCOUNT: &str = "Discord app";
const WAITING: &str = "Rich Presence is on, waiting for the Discord app";
const OFF: &str = "Rich Presence is off";
const NOTE: &str = "Rich Presence only needs the Discord app running. Connect your Discord account in Settings → Account to show your server roles as badges.";
const FORMATS: &[&str] = &[
  "Artist",
  "Song title",
  "Artist - Song",
  "Song - Artist",
  "Liner",
];
type Row = (&'static str, &'static str);
const STATUS: Row = (
  "Status line",
  "Choose what appears in Discord's 'Listening to...' status header.",
);
const DISPLAY: [Row; 5] = [
  (
    "Playback timeline",
    "Display interactive progress bar with elapsed and remaining track time.",
  ),
  (
    "Track artwork",
    "Show track or album cover in the Discord activity card.",
  ),
  (
    "Artist photo",
    "Show the artist photo when track artwork is off, or as a small badge on the cover.",
  ),
  (
    "Show when paused",
    "Keep status visible on Discord with a paused indicator when music is paused.",
  ),
  (
    "Show when idle",
    "Keep Rich Presence visible with a profile link when nothing is playing.",
  ),
];
const BUTTONS: [Row; 3] = [
  (
    "“Listen on Liner” button",
    "Add an interactive button linking to the song on Liner.",
  ),
  (
    "Profile link button",
    "Add a button linking to your Liner profile.",
  ),
  (
    "“Download Liner” button",
    "Add an interactive button linking to tryliner.fun to download the app.",
  ),
];

pub(super) struct DiscordUi {
  enabled: bool,
  format: usize,
  display: [bool; DISPLAY.len()],
  buttons: [bool; BUTTONS.len()],
}

impl Default for DiscordUi {
  fn default() -> Self {
    Self {
      enabled: true,
      format: 0,
      display: [true; DISPLAY.len()],
      buttons: [true, false, true],
    }
  }
}

impl DiscordUi {
  fn can_toggle_button(&self, index: usize) -> bool {
    self.enabled && (self.buttons[index] || self.buttons.iter().filter(|&&on| on).count() < 2)
  }
}

fn matches_row((title, description): Row, query: &str) -> bool {
  title.to_lowercase().contains(query) || description.to_lowercase().contains(query)
}

fn matches_account(query: &str) -> bool {
  [
    ACCOUNT,
    WAITING,
    OFF,
    "Broadcast your active music playback to your Discord profile.",
  ]
  .iter()
  .any(|text| text.to_lowercase().contains(query))
}

pub(super) fn matches_query(query: &str) -> bool {
  matches_account(query)
    || matches_row(STATUS, query)
    || DISPLAY
      .iter()
      .chain(&BUTTONS)
      .any(|&row| matches_row(row, query))
}

impl Settings {
  fn discord_account(&self, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let enabled = self.discord.enabled;
    let switch = self
      .setting_switch(ACCOUNT, enabled, true, window, cx)
      .on_click(cx.listener(|view, _, _, cx| {
        view.pressed_toggle = None;
        view.user_interacted = true;
        view.discord.enabled ^= true;
        view.dismiss_menu(cx);
        cx.notify();
      }));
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
          .rounded(px(8.))
          .bg(c.fill)
          .child(
            svg()
              .path("settings/discord.svg")
              .size(px(18.))
              .text_color(c.muted),
          ),
      )
      .child(
        div()
          .min_w_0()
          .flex_1()
          .flex()
          .flex_col()
          .gap(px(2.))
          .child(
            div()
              .truncate()
              .font_weight(FontWeight::SEMIBOLD)
              .text_size(px(14.))
              .line_height(px(20.))
              .child(ACCOUNT),
          )
          .child(
            div()
              .truncate()
              .text_color(c.muted)
              .text_size(px(12.))
              .line_height(px(18.))
              .child(if enabled { WAITING } else { OFF }),
          ),
      )
      .child(switch)
  }

  pub(super) fn discord(&self, query: &str, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let state = &self.discord;
    let mut list = div()
      .w_full()
      .flex()
      .flex_col()
      .gap(px(28.))
      .px(px(20.))
      .pt(px(2.))
      .pb(px(20.));
    if matches_account(query) {
      list = list.child(
        div()
          .flex()
          .flex_col()
          .flex_shrink_0()
          .gap(px(8.))
          .child(self.discord_account(window, cx))
          .when(query.is_empty(), |block| {
            block.child(
              div()
                .px(px(2.))
                .text_color(c.muted)
                .text_size(px(12.))
                .line_height(px(17.))
                .child(NOTE),
            )
          }),
      );
    }
    for (heading, fields, buttons) in [
      ("Display", DISPLAY.as_slice(), false),
      ("Profile buttons", BUTTONS.as_slice(), true),
    ] {
      let mut rows = Vec::new();
      if !buttons && matches_row(STATUS, query) {
        let control = self.menu_select(
          STATUS.0,
          FORMATS,
          state.format,
          210.,
          state.enabled,
          window,
          cx,
          |view, format, cx| {
            view.discord.format = format;
            view.user_interacted = true;
            cx.notify();
          },
        );
        rows.push(self.setting_row(STATUS.0, STATUS.1.into(), None, control, window, cx));
      }
      for (index, &(title, description)) in fields.iter().enumerate() {
        if !matches_row((title, description), query) {
          continue;
        }
        let (checked, enabled) = if buttons {
          (state.buttons[index], state.can_toggle_button(index))
        } else {
          (state.display[index], state.enabled)
        };
        let switch = self
          .setting_switch(title, checked, enabled, window, cx)
          .when(enabled, |switch| {
            switch.on_click(cx.listener(move |view, _, _, cx| {
              view.pressed_toggle = None;
              view.user_interacted = true;
              if buttons {
                if view.discord.can_toggle_button(index) {
                  view.discord.buttons[index] ^= true;
                }
              } else if view.discord.enabled {
                view.discord.display[index] ^= true;
              }
              cx.notify();
            }))
          });
        rows.push(self.setting_row(title, description.into(), None, switch, window, cx));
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
                .child(heading),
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
        .id("discord-scroll")
        .size_full()
        .overflow_y_scroll()
        .track_scroll(&self.scroll)
        .child(list),
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn discord_starts_with_artist_and_at_most_two_profile_buttons() {
    let mut ui = DiscordUi::default();
    assert_eq!(FORMATS[ui.format], "Artist");
    assert_eq!(ui.buttons, [true, false, true]);
    assert!(!ui.can_toggle_button(1));
    assert!(ui.can_toggle_button(2));
    ui.buttons[2] = false;
    assert!(ui.can_toggle_button(1));
    ui.buttons[1] = true;
    assert!(!ui.can_toggle_button(2));
    ui.enabled = false;
    assert!((0..BUTTONS.len()).all(|i| !ui.can_toggle_button(i)));
    assert_eq!(ui.buttons, [true, true, false]);
  }

  #[test]
  fn discord_search_finds_the_account_and_every_row() {
    assert!(matches_account("rich presence"));
    assert!(matches_query("listening to"));
    assert!(matches_query("small badge"));
    for row in DISPLAY.iter().chain(&BUTTONS) {
      assert!(matches_query(&row.0.to_lowercase()));
    }
    assert!(!matches_query("cache size"));
  }
}

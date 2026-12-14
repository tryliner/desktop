use gpui::{Context, Div, Window, div, prelude::*, px};

use super::Settings;

// UI preview only. Never read or change the host's output device.
pub(super) struct PlaybackState {
  autoplay: bool,
  double_click: usize,
  context: usize,
  output: usize,
  pause: bool,
}

impl Default for PlaybackState {
  fn default() -> Self {
    Self {
      autoplay: true,
      double_click: 0,
      context: 0,
      output: 0,
      pause: true,
    }
  }
}

const ACTIONS: &[&str] = &["Play instantly", "Play next", "Add to queue"];
const CONTEXTS: &[&str] = &["Resume last queue", "Start empty"];
const OUTPUTS: &[&str] = &["System default", "Speakers", "Headphones"];

#[derive(Clone, Copy)]
enum Control {
  Autoplay,
  DoubleClick,
  Context,
  Output,
  Pause,
}

const ROWS: &[(Control, &str, &str)] = &[
  (
    Control::Autoplay,
    "Autoplay similar tracks",
    "Automatically add similar songs when your queue ends.",
  ),
  (
    Control::DoubleClick,
    "Double-click on track",
    "Action when double-clicking a song.",
  ),
  (
    Control::Context,
    "Default playback context",
    "Restore your last queue on startup or start empty.",
  ),
  (
    Control::Output,
    "Audio output device",
    "Choose where Liner plays audio.",
  ),
  (
    Control::Pause,
    "Pause on device change",
    "Automatically pause playback when the audio output device changes.",
  ),
];

fn rows(query: &str) -> impl Iterator<Item = (Control, &'static str, &'static str)> + '_ {
  ROWS.iter().copied().filter(move |(_, title, description)| {
    title.to_lowercase().contains(query) || description.to_lowercase().contains(query)
  })
}

pub(super) fn matches_query(query: &str) -> bool {
  rows(query).next().is_some()
}

impl Settings {
  pub(super) fn playback(&self, query: &str, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let state = &self.playback_state;
    let mut visible = rows(query).peekable();
    let empty = visible.peek().is_none();
    let mut card = div()
      .flex()
      .flex_col()
      .py(px(4.))
      .bg(self.colors.fill)
      .rounded(px(12.));

    for (control, title, description) in visible {
      let element = match control {
        Control::Autoplay => self
          .setting_switch(title, state.autoplay, true, window, cx)
          .on_click(cx.listener(|view, _, _, cx| {
            view.playback_state.autoplay = !view.playback_state.autoplay;
            cx.notify();
          }))
          .into_any_element(),
        Control::DoubleClick => self
          .setting_segments(
            title,
            ACTIONS,
            state.double_click,
            true,
            window,
            cx,
            |view, index, cx| {
              view.playback_state.double_click = index;
              cx.notify();
            },
          )
          .into_any_element(),
        Control::Context => self
          .setting_segments(
            title,
            CONTEXTS,
            state.context,
            true,
            window,
            cx,
            |view, index, cx| {
              view.playback_state.context = index;
              cx.notify();
            },
          )
          .into_any_element(),
        Control::Output => self
          .menu_select(
            title,
            OUTPUTS,
            state.output,
            180.,
            true,
            window,
            cx,
            |view, index, cx| {
              view.playback_state.output = index;
              cx.notify();
            },
          )
          .into_any_element(),
        Control::Pause => self
          .setting_switch(title, state.pause, true, window, cx)
          .on_click(cx.listener(|view, _, _, cx| {
            view.playback_state.pause = !view.playback_state.pause;
            cx.notify();
          }))
          .into_any_element(),
      };
      card = card.child(self.setting_row(title, description.into(), None, element, window, cx));
    }

    div().flex_1().min_h_0().child(
      div()
        .id("playback-scroll")
        .size_full()
        .overflow_y_scroll()
        .track_scroll(&self.scroll)
        .px(px(20.))
        .pt(px(2.))
        .pb(px(20.))
        .when(!empty, |list| list.child(card))
        .when(empty, |list| {
          list.child(
            div()
              .text_color(self.colors.muted)
              .child("No results found"),
          )
        }),
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn playback_preview_matches_player_defaults() {
    let state = PlaybackState::default();
    assert!(state.autoplay && state.pause);
    assert_eq!(ACTIONS[state.double_click], "Play instantly");
    assert_eq!(CONTEXTS[state.context], "Resume last queue");
    assert_eq!(OUTPUTS[state.output], "System default");
  }

  #[test]
  fn playback_filter_matches_titles_and_descriptions() {
    assert_eq!(rows("").count(), 5);
    assert_eq!(rows("device").count(), 2);
    assert_eq!(
      rows("startup").next().unwrap().1,
      "Default playback context"
    );
    assert!(!matches_query("downloads"));
  }
}

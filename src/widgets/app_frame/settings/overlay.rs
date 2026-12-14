//! Overlay settings are preview state. Nothing here opens a window or registers a hotkey.
use std::time::{Duration, Instant};

use gpui::{Context, Div, Task, Window, div, prelude::*, px, rgb};
use gpui_base::motion::{Easing, Sequence, Transition, transition};

use super::Settings;

const POSITIONS: [&str; 3] = ["Top Left", "Top Middle", "Top Right"];
type Row = (&'static str, &'static str);
const ENABLE: Row = (
  "Enable overlay",
  "Show a floating miniature player above other windows.",
);
const POSITION: Row = (
  "Position",
  "Choose where the overlay appears on your desktop.",
);
const SHORTCUT: Row = (
  "Global shortcut",
  "Toggle the desktop overlay from any application across the system.",
);
const BEHAVIOR: [(Row, bool); 6] = [
  (
    (
      "Auto-show on minimize",
      "Automatically show the overlay when Liner is minimized.",
    ),
    true,
  ),
  (
    (
      "Always on top",
      "Keep the overlay floating above other windows.",
    ),
    true,
  ),
  (
    (
      "Open when the app is not in focus",
      "Bring the overlay up whenever the main window loses focus.",
    ),
    false,
  ),
  (
    (
      "Remember position",
      "Reopen the overlay where you last left it instead of the chosen corner.",
    ),
    false,
  ),
  (
    ("Show lyrics", "Show the line being sung under the overlay."),
    true,
  ),
  (
    (
      "Open the app on double click",
      "Double click the overlay to bring up the main window.",
    ),
    true,
  ),
];

fn visible((title, description): Row, query: &str) -> bool {
  query.is_empty()
    || query == "overlay"
    || title.to_lowercase().contains(query)
    || description.to_lowercase().contains(query)
}

pub(super) fn matches_query(query: &str) -> bool {
  [ENABLE, POSITION, SHORTCUT]
    .into_iter()
    .chain(BEHAVIOR.map(|(row, _)| row))
    .any(|row| visible(row, query))
}

pub(super) struct OverlayState {
  enabled: bool,
  position: usize,
  behavior: [bool; BEHAVIOR.len()],
  mascot: bool,
  unlocked: bool,
  clicks: u8,
  last: Option<Instant>,
}

impl Default for OverlayState {
  fn default() -> Self {
    Self {
      enabled: true,
      position: 1,
      behavior: BEHAVIOR.map(|(_, initial)| initial),
      mascot: false,
      unlocked: false,
      clicks: 0,
      last: None,
    }
  }
}

impl OverlayState {
  fn click(&mut self, overlay: bool, now: Instant) {
    if self.unlocked {
      return;
    }
    if !overlay {
      self.clicks = 0;
      self.last = None;
      return;
    }
    let quick = self
      .last
      .is_some_and(|last| now.saturating_duration_since(last) < Duration::from_millis(600));
    self.clicks = if quick { self.clicks + 1 } else { 1 };
    self.last = Some(now);
    self.unlocked = self.clicks >= 5;
  }
}

impl Settings {
  pub(super) fn overlay_tab_clicked(&mut self, overlay: bool, cx: &mut Context<Self>) {
    self.overlay_state.click(overlay, Instant::now());
    cx.notify();
  }

  pub(super) fn overlay(&self, query: &str, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let state = &self.overlay_state;
    let enabled = state.enabled;
    let card = || {
      div()
        .flex()
        .flex_col()
        .flex_shrink_0()
        .py(px(4.))
        .bg(c.fill)
        .rounded(px(12.))
    };
    let mut group = card();
    if visible(ENABLE, query) {
      let toggle = self
        .setting_switch(ENABLE.0, enabled, true, window, cx)
        .on_click(cx.listener(|view, _, _, cx| {
          view.overlay_state.enabled = !view.overlay_state.enabled;
          cx.notify();
        }));
      group = group.child(self.setting_row(ENABLE.0, ENABLE.1.into(), None, toggle, window, cx));
    }

    let opacity = transition(
      "overlay-dependent-rows",
      if enabled { 1_f32 } else { 0.4 },
      Transition::new(Duration::from_millis(200)).easing(Easing::EaseInOut),
      window,
      cx,
    );
    let mut rows = div().flex().flex_col().flex_shrink_0().opacity(opacity);
    if visible(POSITION, query) {
      let picker = self.setting_segments(
        "overlay-position",
        &POSITIONS,
        state.position,
        enabled,
        window,
        cx,
        |view, index, cx| {
          view.overlay_state.position = index;
          cx.notify();
        },
      );
      rows = rows.child(self.setting_row(POSITION.0, POSITION.1.into(), None, picker, window, cx));
    }
    if visible(SHORTCUT, query) {
      let recorder = self.overlay_shortcut_recorder(enabled, window, cx);
      rows =
        rows.child(self.setting_row(SHORTCUT.0, SHORTCUT.1.into(), None, recorder, window, cx));
    }
    for (index, ((title, description), _)) in BEHAVIOR.into_iter().enumerate() {
      if !visible((title, description), query) {
        continue;
      }
      let toggle = self
        .setting_switch(title, state.behavior[index], enabled, window, cx)
        .when(enabled, |button| {
          button.on_click(cx.listener(move |view, _, _, cx| {
            let checked = &mut view.overlay_state.behavior[index];
            *checked = !*checked;
            cx.notify();
          }))
        });
      rows = rows.child(self.setting_row(title, description.into(), None, toggle, window, cx));
    }

    let mut list = div()
      .flex()
      .flex_col()
      .w_full()
      .gap(px(28.))
      .px(px(20.))
      .pt(px(2.))
      .pb(px(20.));
    if matches_query(query) {
      list = list.child(group.child(rows));
    } else {
      list = list.child(div().text_color(c.muted).child("No results found"));
    }
    if state.unlocked && query.is_empty() {
      let title = "Claude my beloved";
      let toggle = self
        .setting_switch(title, state.mascot, true, window, cx)
        .on_click(cx.listener(|view, _, _, cx| {
          view.overlay_state.mascot = !view.overlay_state.mascot;
          cx.notify();
        }));
      let row = self.setting_row(
        title,
        "A tiny Claude vibes to your lyrics under the overlay and spins on every new line. Wrote half this app, now dances to the other half.".into(),
        None, toggle, window, cx,
      );
      list = list.child(
        div()
          .relative()
          .flex_shrink_0()
          .pt(px(24.))
          .child(mascot(state.mascot, window, cx))
          .child(card().child(row)),
      );
    }

    div().flex_1().min_h_0().child(
      div()
        .id("overlay-settings-scroll")
        .size_full()
        .overflow_y_scroll()
        .track_scroll(&self.scroll)
        .child(list),
    )
  }
}

// The 14 × 8 settings sprite is drawn at 3 logical pixels per cell.
const REST: [&str; 6] = [
  "...XXXXXXXX...",
  "...XEXXXXEX...",
  ".XXXXXXXXXXXX.",
  "...XXXXXXXX...",
  "...XXXXXXXX...",
  "...X.X..X.X...",
];
const SIDE: [&str; 6] = [
  "....XXXXXX....",
  "....XXXXEX....",
  "....XXXXXXXX..",
  "....XXXXXX....",
  "....XXXXXX....",
  "....X.X.X.X...",
];

struct Blink {
  closed: bool,
  _timer: Task<()>,
}

fn mascot(on: bool, window: &mut Window, cx: &mut Context<Settings>) -> Div {
  // The keyed timer drops when this card leaves the tree. No idle animation frames.
  let blink = !cx.reduce_motion()
    && window
      .use_keyed_state("overlay-blink", cx, |_, cx: &mut Context<Blink>| {
        let timer = cx.spawn(async move |entity, cx| {
          loop {
            for (delay, closed) in [(3680, true), (160, false)] {
              cx.background_executor()
                .timer(Duration::from_millis(delay))
                .await;
              if entity
                .update(cx, |blink, cx| {
                  blink.closed = closed;
                  cx.notify();
                })
                .is_err()
              {
                return;
              }
            }
          }
        });
        Blink {
          closed: false,
          _timer: timer,
        }
      })
      .read(cx)
      .closed;

  let id = if on {
    "overlay-turn-on"
  } else {
    "overlay-turn-off"
  };
  let progress = Sequence::new(id, 0_f32)
    .with_step(
      1.,
      Transition::new(Duration::from_millis(360)).easing(Easing::Linear),
    )
    .sample(window, cx)
    .into_value();
  let step = (progress * 4.) as usize;
  let height = ((1. - (2. * progress - 1.).abs()) * 4.).round();
  let cells = if matches!(step, 0 | 2) { SIDE } else { REST };
  let mut sprite = div()
    .absolute()
    .left(px(18.))
    .top(px(-3. * height))
    .w(px(42.))
    .h(px(24.));
  for (y, line) in cells.into_iter().enumerate() {
    for (x, cell) in line.bytes().enumerate() {
      if cell == b'.' {
        continue;
      }
      let x = if step == 2 { 13 - x } else { x };
      let eye = cell == b'E' && step != 1 && !(step >= 4 && blink);
      sprite = sprite.child(
        div()
          .absolute()
          .left(px(x as f32 * 3.))
          .top(px((y + 2) as f32 * 3.))
          .size(px(3.))
          .bg(rgb(if eye { 0 } else { 0xd97757 })),
      );
    }
  }
  sprite
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn matches_default_overlay_and_searchable_rows() {
    let state = OverlayState::default();
    assert!(state.enabled && !state.unlocked && !state.mascot);
    assert_eq!(POSITIONS[state.position], "Top Middle");
    assert_eq!(state.behavior, [true, true, false, false, true, true]);
    for query in [
      "global shortcut",
      "double click",
      "lyrics",
      "above other windows",
      "minimize",
    ] {
      assert!(matches_query(query), "{query}");
    }
    assert!(!matches_query("claude"));
    assert!(!matches_query("discord"));
  }

  #[test]
  fn mascot_requires_five_quick_clicks_without_changing_tabs() {
    let mut state = OverlayState::default();
    let now = Instant::now();
    for _ in 0..4 {
      state.click(true, now);
    }
    let later = now + Duration::from_millis(600);
    state.click(true, later);
    assert!(!state.unlocked);
    state.click(false, later);
    for _ in 0..4 {
      state.click(true, later);
    }
    assert!(!state.unlocked);
    state.click(true, later);
    assert!(state.unlocked);
  }
}

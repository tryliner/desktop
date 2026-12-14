//! Pointer feedback without moving the hit box or replacing click/focus behavior.
use std::time::{Duration, Instant};

use gpui::{App, Div, Element, Entity, MouseButton, Stateful, Window, prelude::*};
use gpui_base::motion::{Spring, spring};

const PRESSED: f32 = 0.74;
const HOVERED: f32 = 0.89;

#[derive(Default)]
struct Pointer {
  hovered: bool,
  down: bool,
  last_press: Option<Instant>,
}

impl Pointer {
  fn hover(state: &Entity<Self>, hovered: bool, cx: &mut App) {
    if state.read(cx).hovered != hovered {
      state.update(cx, |pointer, cx| {
        pointer.hovered = hovered;
        cx.notify();
      });
    }
  }

  fn press(&mut self, now: Instant) {
    self.down = true;
    self.last_press = Some(now);
  }

  fn release(state: &Entity<Self>, cx: &mut App) {
    if state.read(cx).down {
      state.update(cx, |pointer, cx| {
        pointer.down = false;
        cx.notify();
      });
    }
  }

  // A down/up pair can arrive between two paints. Give the spring an impulse
  // even then, without delaying the click or scheduling a per-control timer.
  fn target(&self, now: Instant, reduced: bool) -> (f32, bool) {
    let impulse = !reduced
      && !self.down
      && self
        .last_press
        .is_some_and(|start| now.saturating_duration_since(start) < Duration::from_millis(48));
    let opacity = if self.down || impulse {
      PRESSED
    } else if self.hovered {
      HOVERED
    } else {
      1.
    };
    (opacity, impulse)
  }
}

pub trait ControlMotion: Sized {
  /// Use for controls that already implement their own hover (e.g. tabs).
  fn press_motion(self, window: &mut Window, cx: &mut App) -> Self;
  /// Use when this control has no other hover choreography.
  fn pointer_motion(self, window: &mut Window, cx: &mut App) -> Self;
}

impl ControlMotion for Stateful<Div> {
  fn press_motion(self, window: &mut Window, cx: &mut App) -> Self {
    feedback(self, false, window, cx)
  }
  fn pointer_motion(self, window: &mut Window, cx: &mut App) -> Self {
    feedback(self, true, window, cx)
  }
}

fn feedback(
  button: Stateful<Div>,
  hover: bool,
  window: &mut Window,
  cx: &mut App,
) -> Stateful<Div> {
  let Some(id) = Element::id(&button) else {
    return button;
  };
  let state = window.use_keyed_state((id.clone(), "pointer-state"), cx, |_, _| Pointer::default());
  let (target, impulse) = state
    .read(cx)
    .target(cx.background_executor().now(), cx.reduce_motion());
  if impulse {
    window.request_animation_frame();
  }
  let policy = Spring::new(Duration::from_millis(if target == PRESSED {
    160
  } else {
    296
  }))
  .with_damping(0.825)
  .with_epsilon(0.001);
  let alpha = spring((id, "pointer-alpha"), target, policy, window, cx);
  let press = state.clone();
  let release = state.clone();
  button
    .when(alpha < 1., |button| button.opacity(alpha.max(0.)))
    .focus_visible(|style| style.border_1().border_color(gpui::rgb(0x888888)))
    .when(hover, |button| {
      // GPUI also reports enter when layout moves under a stationary mouse.
      // Scrolling through swatches must not start a spring on every one.
      // Keep native leave for scrolling away, keyboard input and window exit.
      let enter = state.clone();
      let leave = state.clone();
      button
        .on_mouse_move(move |event, _, cx| {
          if event.pressed_button.is_none() && !cx.has_active_drag() {
            Pointer::hover(&enter, true, cx);
          }
        })
        .on_hover(move |on, _, cx| {
          if !*on {
            Pointer::hover(&leave, false, cx);
          }
        })
    })
    .on_mouse_down(MouseButton::Left, move |_, _, cx| {
      press.update(cx, |pointer, cx| {
        pointer.press(cx.background_executor().now());
        cx.notify();
      });
    })
    .on_mouse_up(MouseButton::Left, move |_, _, cx| {
      Pointer::release(&release, cx)
    })
    .on_mouse_up_out(MouseButton::Left, move |_, _, cx| {
      Pointer::release(&state, cx)
    })
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn fast_click_has_one_short_impulse_unless_motion_is_reduced() {
    let now = Instant::now();
    let mut pointer = Pointer::default();
    assert_eq!(pointer.target(now, false), (1., false));
    pointer.hovered = true;
    pointer.press(now);
    assert_eq!(pointer.target(now, true), (0.74, false));
    pointer.down = false;
    assert_eq!(pointer.target(now, true), (0.89, false));
    assert_eq!(pointer.target(now, false), (0.74, true));
    assert_eq!(
      pointer.target(now + Duration::from_millis(48), false),
      (0.89, false)
    );
  }
}

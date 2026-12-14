//! A switch stays a native click target. Only the thumb follows the drag;
//! the caller's state changes once, when a release chooses a different side.
use std::{
  cell::Cell,
  rc::Rc,
  time::{Duration, Instant},
};

use gpui::{
  ClickEvent, Context, Div, MouseButton, MouseMoveEvent, Pixels, Point, Rgba, Role, Stateful,
  Toggled, Window, canvas, div, prelude::*, px,
};
use gpui_base::motion::{Easing, Transition, transition};

use super::Settings;
use crate::shared::motion::{SWITCH_EASE, color_mix};

const TRAVEL: f32 = 16.;
const SLOP: f32 = 3.;
const RELAX: Duration = Duration::from_millis(100);

#[derive(Clone, Copy)]
pub(super) struct Press {
  label: &'static str,
  down: Point<Pixels>,
  middle: Pixels,
  dragging: bool,
  x: Pixels,
  moved: Instant,
  speed: f32,
}

impl Press {
  fn update(&mut self, pos: Point<Pixels>, now: Instant) -> bool {
    if (pos.y - self.down.y).abs() > px(12.) {
      return false;
    }
    self.dragging |= (pos.x - self.down.x).abs() >= px(SLOP);
    let elapsed = now.saturating_duration_since(self.moved).as_secs_f32();
    self.speed = (f32::from((pos.x - self.x).abs()) / elapsed.max(0.008) / 750.).min(1.);
    self.x = pos.x;
    self.moved = now;
    true
  }

  fn position(self) -> f32 {
    (0.5 + f32::from(self.x - self.middle) / TRAVEL).clamp(0., 1.)
  }

  fn changes(self, checked: bool, inside: bool) -> bool {
    if self.dragging {
      if (self.x - self.middle).abs() <= px(0.5) {
        return false;
      }
      (self.x > self.middle) != checked
    } else {
      inside
    }
  }

  fn strain(self, now: Instant, window: &Window) -> f32 {
    let edge = ((f32::from((self.x - self.middle).abs()) - TRAVEL / 2.) / 12.).clamp(0., 1.);
    let age = now.saturating_duration_since(self.moved).as_secs_f32() / RELAX.as_secs_f32();
    let speed = self.speed * (1. - Easing::EaseOut.sample(age.min(1.)));
    if speed > 0.01 {
      window.request_animation_frame();
    }
    speed * 1.6 - edge * 0.9
  }
}

impl Settings {
  pub(crate) fn cancel_switch(&mut self, cx: &mut Context<Self>) -> bool {
    if self.pressed_toggle.take().is_none() {
      return false;
    }
    cx.notify();
    true
  }

  fn release_switch(
    &mut self,
    label: &'static str,
    checked: bool,
    position: Point<Pixels>,
    inside: bool,
    cx: &mut Context<Self>,
  ) -> bool {
    let Some(mut press) = self.pressed_toggle.filter(|p| p.label == label) else {
      return false;
    };
    self.cancel_switch(cx);
    press.update(position, cx.background_executor().now()) && press.changes(checked, inside)
  }

  pub(super) fn setting_switch(
    &self,
    label: &'static str,
    checked: bool,
    enabled: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
    change: impl Fn(&mut Self, &mut Context<Self>) + Copy + 'static,
  ) -> Stateful<Div> {
    let c = self.colors;
    let hovered = enabled && self.hovered_toggle == Some(label);
    let press = self
      .pressed_toggle
      .filter(|p| enabled && !self.passive_body && p.label == label);
    let drag = press.filter(|p| p.dragging);
    let reduced = cx.reduce_motion();
    let endpoint = if checked { 1. } else { 0. };
    let policy = if drag.is_some() || reduced {
      Duration::ZERO
    } else {
      Duration::from_millis(150)
    };
    let position = transition(
      (label, "switch-position"),
      drag.map_or(endpoint, Press::position),
      Transition::new(policy).easing(SWITCH_EASE),
      window,
      cx,
    );
    let strain = drag
      .filter(|_| !reduced)
      .map_or(0., |p| p.strain(cx.background_executor().now(), window));
    let strain = transition(
      (label, "switch-strain"),
      strain,
      Transition::new(policy).easing(SWITCH_EASE),
      window,
      cx,
    );
    let width = px(18. + strain);
    let height = px(18. - strain * 0.5);
    let left = px(2.) + (px(34.) - width) * position;
    let hover = transition(
      (label, "switch-hover"),
      if hovered { 1_f32 } else { 0. },
      Transition::new(Duration::from_millis(150)).easing(Easing::EaseOut),
      window,
      cx,
    );
    let off = color_mix(c.track_off, c.track_off_hover, hover);
    let on = Rgba {
      a: c.accent_fill.a * (1. - hover * 0.1),
      ..c.accent_fill
    };
    let track = color_mix(off, on, position);
    let ink = color_mix(c.knob_off, c.accent_ink, position);

    let middle = Rc::new(Cell::new(px(0.)));
    let anchor = middle.clone();
    div()
      .on_children_prepainted(move |children, _, _| {
        if let Some(thumb) = children.first() {
          anchor.set(thumb.left() - left + px(19.));
        }
      })
      .id(label)
      .when(!self.passive_body, |toggle| toggle.role(Role::Switch))
      .when(!self.passive_body, |toggle| toggle.aria_label(label))
      .when(!self.passive_body, |toggle| {
        toggle.aria_toggled(if checked {
          Toggled::True
        } else {
          Toggled::False
        })
      })
      .when(!enabled, |toggle| toggle.opacity(0.4))
      .relative()
      .flex_shrink_0()
      .w(px(38.))
      .h(px(22.))
      .rounded_full()
      .bg(track)
      .when(enabled && !self.passive_body, |toggle| {
        toggle
          .tab_index(0)
          .cursor_pointer()
          .on_hover(cx.listener(move |view, on: &bool, _, cx| {
            view.hovered_toggle = on.then_some(label);
            cx.notify();
          }))
          .on_mouse_down(
            MouseButton::Left,
            cx.listener(move |view, event: &gpui::MouseDownEvent, _, cx| {
              view.pressed_toggle = Some(Press {
                label,
                down: event.position,
                middle: middle.get(),
                dragging: false,
                x: event.position.x,
                moved: cx.background_executor().now(),
                speed: 0.,
              });
              cx.notify();
            }),
          )
          .on_mouse_up_out(
            MouseButton::Left,
            cx.listener(move |view, event: &gpui::MouseUpEvent, _, cx| {
              if view.release_switch(label, checked, event.position, false, cx) {
                change(view, cx);
              }
            }),
          )
          .on_click(cx.listener(move |view, event: &ClickEvent, _, cx| {
            let activate = match event {
              ClickEvent::Mouse(mouse) => {
                view.release_switch(label, checked, mouse.up.position, true, cx)
              }
              _ => {
                view.cancel_switch(cx);
                true
              }
            };
            if activate {
              change(view, cx);
            }
          }))
      })
      .child(
        div()
          .absolute()
          .left(left)
          .top((px(22.) - height) / 2.)
          .w(width)
          .h(height)
          .rounded_full()
          .bg(ink),
      )
      .when(press.is_some() && !self.passive_body, |toggle| {
        // Keep tracking beyond either horizontal edge without starting a GPUI
        // drag/drop session. Listeners disappear with the active press.
        let moved = cx.listener(move |view, event: &MouseMoveEvent, _, cx| {
          if let Some(p) = view.pressed_toggle.as_mut().filter(|p| p.label == label) {
            if !event.dragging() || !p.update(event.position, cx.background_executor().now()) {
              view.pressed_toggle = None;
            }
            cx.notify();
          }
        });
        let cancel = cx.listener(|view, _: &gpui::ScrollEvent, _, cx| {
          view.cancel_switch(cx);
        });
        toggle.child(
          canvas(
            |_, _, _| (),
            move |_, _, window, _| {
              window.on_mouse_event(move |event: &MouseMoveEvent, phase, window, cx| {
                if phase.capture() {
                  moved(event, window, cx);
                }
              });
              window.on_mouse_event(move |event: &gpui::ScrollEvent, phase, window, cx| {
                if phase.capture() {
                  cancel(event, window, cx);
                }
              });
            },
          )
          .absolute()
          .inset_0(),
        )
      })
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use gpui::point;

  fn press(x: f32) -> Press {
    Press {
      label: "Autoplay",
      down: point(px(x), px(11.)),
      middle: px(19.),
      dragging: false,
      x: px(x),
      moved: Instant::now(),
      speed: 0.,
    }
  }

  #[test]
  fn jitter_is_a_click_but_a_reversed_drag_does_not_toggle() {
    let mut p = press(11.);
    let now = p.moved;
    assert!(p.update(point(px(13.), px(12.)), now));
    assert!(p.changes(false, true));
    assert!(!p.changes(false, false));
    assert!(p.update(point(px(27.), px(11.)), now));
    assert!(p.changes(false, true));
    assert!(p.update(point(px(11.), px(11.)), now));
    assert!(!p.changes(false, true));
  }

  #[test]
  fn drag_clamps_to_both_ends_and_vertical_travel_cancels() {
    let mut p = press(27.);
    let now = p.moved;
    assert!(p.update(point(px(-20.), px(12.)), now));
    assert_eq!(p.position(), 0.);
    assert!(p.changes(true, false));
    assert!(p.update(point(px(19.), px(11.)), now));
    assert_eq!(p.position(), 0.5);
    assert!(!p.changes(true, true));
    assert!(p.update(point(px(48.), px(11.)), now));
    assert_eq!(p.position(), 1.);
    assert!(!p.changes(true, false));
    assert!(!p.update(point(px(0.), px(35.)), now));
  }
}

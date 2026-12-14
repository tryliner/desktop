//! A switch stays a native click target. Dragging previews a snap;
//! the caller's state changes once, when a release chooses a different side.
use std::{cell::Cell, rc::Rc, time::Duration};

use gpui::{
  ClickEvent, Context, Div, MouseButton, MouseMoveEvent, Pixels, Point, Rgba, Role, Stateful,
  Toggled, Window, canvas, div, prelude::*, px,
};
use gpui_base::motion::{Easing, Transition, spring, transition};

use super::Settings;
use crate::shared::motion::{color_mix, physics_spring};

// Three-pixel dead band around the midpoint prevents jitter after a snap.
const HYSTERESIS: f32 = 1.5;
const SLOP: f32 = 3.;

#[derive(Clone, Copy)]
pub(super) struct Press {
  label: &'static str,
  down: Point<Pixels>,
  middle: Pixels,
  dragging: bool,
  preview: bool,
}

impl Press {
  fn update(&mut self, pos: Point<Pixels>) -> bool {
    if (pos.y - self.down.y).abs() > px(12.) {
      return false;
    }
    self.dragging |= (pos.x - self.down.x).abs() >= px(SLOP);
    if self.dragging {
      let delta = pos.x - self.middle;
      if delta.abs() >= px(HYSTERESIS) {
        self.preview = delta > px(0.);
      }
    }
    true
  }

  fn changes(self, checked: bool, inside: bool) -> bool {
    if self.dragging {
      self.preview != checked
    } else {
      inside
    }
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
    press.update(position) && press.changes(checked, inside)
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
    // No continuous pointer target: retarget only at a detent or release.
    // GPUI settles both springs immediately when motion is reduced.
    let preview = drag.map_or(checked, |p| p.preview);
    let snap = physics_spring(2500., 80., 1.).with_epsilon(0.002);
    let position = spring(
      (label, "switch-position"),
      if preview { 1_f32 } else { 0. },
      snap,
      window,
      cx,
    )
    .clamp(0., 1.);
    let stretch = spring(
      (label, "switch-stretch"),
      if drag.is_some() && !cx.reduce_motion() {
        1_f32
      } else {
        0.
      },
      physics_spring(1950., 70., 1.).with_epsilon(0.005),
      window,
      cx,
    )
    .clamp(0., 1.);
    let width = px(18. + 4. * stretch);
    let height = px(18. - stretch);
    let left = px(2.) + (px(34.) - width) * position;
    let hover = transition(
      (label, "switch-hover"),
      if hovered { 1_f32 } else { 0. },
      Transition::new(Duration::from_millis(150)).easing(Easing::EaseOut),
      window,
      cx,
    );
    let off = color_mix(c.track_off, c.track_off_hover, hover);
    let track_on = if c.dark { c.accent.fill } else { c.accent.text };
    let knob_on = if c.dark { c.accent.ink } else { c.knob_off };
    let on = Rgba {
      a: track_on.a * (1. - hover * 0.1),
      ..track_on
    };
    let track = color_mix(off, on, position);
    let ink = color_mix(c.knob_off, knob_on, position);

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
                preview: checked,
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
            if !event.dragging() || !p.update(event.position) {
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
      preview: x > 19.,
    }
  }

  #[test]
  fn jitter_is_a_click_but_a_reversed_drag_does_not_toggle() {
    let mut p = press(11.);
    assert!(p.update(point(px(13.), px(12.))));
    assert!(p.changes(false, true));
    assert!(!p.changes(false, false));
    assert!(p.update(point(px(27.), px(11.))));
    assert!(p.changes(false, true));
    assert!(p.update(point(px(11.), px(11.))));
    assert!(!p.changes(false, true));
  }

  #[test]
  fn drag_clamps_to_both_ends_and_vertical_travel_cancels() {
    let mut p = press(27.);
    assert!(p.update(point(px(-20.), px(12.))));
    assert!(!p.preview);
    assert!(p.changes(true, false));
    assert!(p.update(point(px(19.), px(11.))));
    assert!(!p.preview);
    assert!(p.changes(true, true));
    assert!(p.update(point(px(48.), px(11.))));
    assert!(p.preview);
    assert!(!p.changes(true, false));
    assert!(!p.update(point(px(0.), px(35.))));
  }

  #[test]
  fn drag_preview_latches_until_crossing_back_and_commits_only_on_release() {
    let mut p = press(11.);
    for (x, expected) in [
      (18., false),
      (20., false),
      (21., true),
      (18., true),
      (17., false),
    ] {
      assert!(p.update(point(px(x), px(11.))));
      assert_eq!(p.preview, expected);
      assert_eq!(p.changes(false, true), expected);
    }
    assert!(p.dragging);
    assert!(!p.changes(false, false));
  }
}

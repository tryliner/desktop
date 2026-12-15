use super::{Axis, Popup, SpeedSettings};
use gpui::{
  Div, MouseButton, MouseMoveEvent, MouseUpEvent, Role, Stateful, canvas, div, point, prelude::*,
  px,
};

const TICK_GAP: f32 = 8.;

impl Axis {
  fn drag_value(self, origin: f32, delta: f32) -> f32 {
    let (_, lo, hi, step) = self.spec();
    let ticks = (delta / TICK_GAP).round();
    if ticks == 0. {
      // Linked pitch may be between ticks. A vertical drag must leave it alone.
      return origin;
    }
    let start = ((origin - lo) / step).round();
    (lo + (start + ticks) * step).clamp(lo, hi)
  }
}

impl Popup {
  pub(super) fn axis(&self, axis: Axis) -> Div {
    let s = self.settings;
    let (title, lo, hi, step) = axis.spec();
    let value = axis.value(s);
    let nudge = |delta: f32, label: &'static str, sign: &'static str| {
      let id = (title, u32::from(delta > 0.));
      let button = if (delta < 0. && value <= lo) || (delta > 0. && value >= hi) {
        div()
          .id(id)
          .role(Role::Button)
          .aria_label(label)
          .aria_description("Unavailable")
          .flex()
          .items_center()
          .justify_center()
          .rounded(px(6.))
          .opacity(0.4)
      } else {
        self.button(id, label, axis.set(s, value + delta))
      };
      button
        .bg(self.colors().selected)
        .h(px(28.))
        .w(px(36.))
        .text_size(px(17.))
        .child(sign)
    };
    let text = axis.format(value);
    let middle = if matches!(axis, Axis::Depth) {
      div().child(text).into_any_element()
    } else {
      self
        .button(
          (title, 2u32),
          "Reset",
          axis.set(s, axis.value(SpeedSettings::default())),
        )
        .w(px(64.))
        .h(px(28.))
        .bg(self.colors().selected)
        .child(text)
        .into_any_element()
    };
    div()
      .h(px(100.))
      .flex_shrink_0()
      .flex()
      .flex_col()
      .justify_between()
      .child(div().line_height(px(18.)).child(title))
      .child(self.ruler(axis))
      .child(
        div()
          .flex()
          .items_center()
          .justify_between()
          .child(nudge(-step, "Decrease", "−"))
          .child(middle)
          .child(nudge(step, "Increase", "+")),
      )
  }
  fn ruler(&self, axis: Axis) -> Stateful<Div> {
    let (title, lo, hi, step) = axis.spec();
    let s = self.settings;
    let value = axis.value(s);
    let press = self.state.clone();
    let keys = self.clone();
    let wheel = self.clone();
    let drag = self.clone();
    let mut ruler = div()
      .id(title)
      .relative()
      .h(px(40.))
      .w_full()
      .overflow_hidden()
      .tab_index(0)
      .cursor_col_resize()
      .track_focus(&self.state.rulers[axis as usize])
      .role(Role::Slider)
      .aria_label(title)
      .aria_min_numeric_value(lo as f64)
      .aria_max_numeric_value(hi as f64)
      .aria_numeric_value(value as f64)
      .aria_numeric_value_step(step as f64)
      .focus_visible(|d| d.bg(self.colors().hover))
      .on_key_down(move |e, w, cx| {
        let target = match e.keystroke.key.as_str() {
          "left" | "down" => value - step,
          "right" | "up" => value + step,
          "home" => lo,
          "end" => hi,
          _ => return,
        };
        keys.send(axis.set(s, lo + ((target - lo) / step).round() * step), cx);
        cx.stop_propagation();
        w.prevent_default();
      })
      .on_scroll(move |e, _, cx| {
        let delta = e.delta.pixel_delta(px(16.));
        let direction = if delta.y == px(0.) { -delta.x } else { delta.y };
        if direction != px(0.) {
          wheel.send(
            axis.set(
              s,
              lo + (((value - lo) / step).round() + f32::from(direction).signum()) * step,
            ),
            cx,
          );
        }
        cx.stop_propagation();
      })
      .on_mouse_down(MouseButton::Left, move |e, w, cx| {
        press.rulers[axis as usize].focus(w, cx);
        w.prevent_default();
        press.drag.set(Some((axis, e.position.x, value)));
        cx.stop_propagation();
      });
    let current = self.ticks[axis as usize];
    let center = current.round() as i32;
    for i in center - 17..=center + 17 {
      let x = (i as f32 - current) * TICK_GAP;
      if x.abs() > 134. {
        continue;
      }
      let selected = i == center;
      ruler = ruler.child(
        div()
          .absolute()
          .left(px(132.5 + x))
          .top(px(17.))
          .w(px(3.))
          .h(px(19.))
          .rounded_full()
          .bg(if selected {
            self.page.accent.text
          } else {
            self.colors().foreground
          })
          .opacity(if selected {
            1.
          } else {
            0.35 * ((134. - x.abs()) / 59.).clamp(0., 1.)
          }),
      );
    }
    let mut ink = self.colors().foreground;
    ink.a = 0.45;
    ruler = ruler.child(
      canvas(
        |_, _, _| (),
        move |bounds, _, window, _| {
          let mut path = gpui::PathBuilder::fill();
          path.move_to(bounds.origin + point(px(0.), px(0.)));
          path.line_to(bounds.origin + point(px(15.), px(0.)));
          path.line_to(bounds.origin + point(px(7.5), px(11.5)));
          path.close();
          if let Ok(path) = path.build() {
            window.paint_path(path, ink);
          }
        },
      )
      .absolute()
      .left(px(126.5))
      .top(px(0.))
      .w(px(15.))
      .h(px(12.)),
    );
    ruler.child(
      canvas(
        |_, _, _| (),
        move |_, _, w, _| {
          let moving = drag.clone();
          w.on_mouse_event(move |e: &MouseMoveEvent, phase, _, cx| {
            if !phase.capture() {
              return;
            }
            if let Some((_, start, base)) = moving.state.drag.get().filter(|(a, _, _)| *a == axis) {
              if e.pressed_button != Some(MouseButton::Left) {
                moving.state.drag.set(None);
                return;
              }
              let target = axis.drag_value(base, f32::from(start - e.position.x));
              let next = axis.set(s, target);
              if axis.value(next) != value {
                moving.send(next, cx);
              }
            }
          });
          let release = drag.state.clone();
          w.on_mouse_event(move |e: &MouseUpEvent, phase, _, _| {
            if phase.capture() && e.button == MouseButton::Left {
              release.drag.set(None);
            }
          });
        },
      )
      .absolute()
      .inset_0(),
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn linked_pitch_does_not_jump_when_drag_starts() {
    let linked = Axis::Rate.set(SpeedSettings::default(), 1.25);
    assert_eq!(linked.pitch, 3.9);
    for delta in [-3., 0., 3.] {
      assert_eq!(Axis::Pitch.drag_value(linked.pitch, delta), linked.pitch);
    }
    assert_eq!(Axis::Pitch.drag_value(linked.pitch, TICK_GAP), 4.5);
    assert_eq!(Axis::Pitch.drag_value(linked.pitch, -TICK_GAP), 3.5);
    assert_eq!(Axis::Rate.drag_value(0.5, -TICK_GAP), 0.5);
    assert_eq!(Axis::Depth.drag_value(100., TICK_GAP), 100.);
  }
}

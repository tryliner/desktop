//! Hue and saturation preview for the last accent swatch. No persistent settings.
use crate::shared::motion::ControlMotion;
use gpui::{
  Anchor, AnchoredPositionMode, Bounds, BoxShadow, Context, CursorStyle, Div, KeyDownEvent,
  MouseButton, MouseDownEvent, MouseMoveEvent, Pixels, Point, RenderImage, Role, Window, anchored,
  deferred, div, img, point, prelude::*, px, relative, rgb, rgba, size,
};
use gpui_base::motion::{Transition, transition};
use image::{Frame, Rgba, RgbaImage};
use std::{
  cell::Cell,
  rc::Rc,
  sync::{Arc, LazyLock},
  time::Duration,
};

use super::{ACCENT_EASE, Accent, RING_PAD, SWATCH_SIZE, Settings};

#[derive(Clone, Copy)]
struct Color {
  hue: f32,
  saturation: f32,
}

impl Color {
  fn hex(self) -> u32 {
    let channel = |n: f32| {
      let k = (n + self.hue / 60.).rem_euclid(6.);
      let v = 1. - self.saturation * k.min(4. - k).clamp(0., 1.);
      (v * 255.).round() as u32
    };
    (channel(5.) << 16) | (channel(3.) << 8) | channel(1.)
  }

  fn from_point(pos: Point<Pixels>, bounds: Bounds<Pixels>) -> Self {
    let point = pos - bounds.origin;
    Self {
      hue: (point.x / bounds.size.width).clamp(0., 1.) * 360.,
      saturation: 1. - (point.y / bounds.size.height).clamp(0., 1.),
    }
  }

  fn step(&mut self, key: &str, shift: bool) -> bool {
    let (h, s) = if shift { (20., 0.1) } else { (6., 0.02) };
    match key {
      "left" => self.hue = (self.hue - h).rem_euclid(360.),
      "right" => self.hue = (self.hue + h).rem_euclid(360.),
      "up" => self.saturation = (self.saturation + s).min(1.),
      "down" => self.saturation = (self.saturation - s).max(0.),
      _ => return false,
    }
    true
  }
}

pub(super) struct Picker {
  open: bool,
  dragging: bool,
  color: Color,
}

impl Default for Picker {
  fn default() -> Self {
    // The reference starts at #FF7A59.
    Self {
      open: false,
      dragging: false,
      color: Color {
        hue: 60. * 33. / 166.,
        saturation: 166. / 255.,
      },
    }
  }
}

impl Picker {
  pub(super) fn dismiss(&mut self) -> bool {
    self.dragging = false;
    std::mem::take(&mut self.open)
  }
}

// GPUI's image textures are BGRA. Cache both surfaces; moving the selector
// updates a small handle, not the texture or a set of per-pixel elements.
static FIELD: LazyLock<Arc<RenderImage>> = LazyLock::new(|| {
  let pixels = RgbaImage::from_fn(376, 232, |x, y| {
    let color = Color {
      hue: x as f32 * 360. / 375.,
      saturation: 1. - y as f32 / 231.,
    }
    .hex();
    Rgba([color as u8, (color >> 8) as u8, (color >> 16) as u8, 255])
  });
  Arc::new(RenderImage::new([Frame::new(pixels)]))
});

static WHEEL: LazyLock<Arc<RenderImage>> = LazyLock::new(|| {
  const STOPS: [[f32; 3]; 7] = [
    [255., 95., 95.],
    [255., 212., 95.],
    [124., 255., 107.],
    [95., 240., 255.],
    [107., 123., 255.],
    [255., 95., 225.],
    [255., 95., 95.],
  ];
  let pixels = RgbaImage::from_fn(88, 88, |x, y| {
    let angle = (x as f32 - 43.5).atan2(43.5 - y as f32);
    let slice = ((angle / std::f32::consts::TAU).rem_euclid(1.) * 72.).floor();
    let t = (slice + 0.5) / 12.;
    let i = (t as usize).min(5);
    let blend =
      |n: usize| (STOPS[i][n] + (STOPS[i + 1][n] - STOPS[i][n]) * t.fract()).round() as u8;
    Rgba([blend(2), blend(1), blend(0), 255])
  });
  Arc::new(RenderImage::new([Frame::new(pixels)]))
});

impl Settings {
  fn update_accent_at(
    &mut self,
    pos: Point<Pixels>,
    bounds: Bounds<Pixels>,
    cx: &mut Context<Self>,
  ) {
    let color = Color::from_point(pos, bounds);
    self.appearance_preview.picker.color = color;
    self.accent = Accent::Preset(color.hex());
    cx.emit(super::super::Changed);
    cx.notify();
  }

  pub(super) fn custom_swatch(
    &self,
    selected: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let picker = &self.appearance_preview.picker;
    let open = picker.open;
    let progress = transition(
      "custom-accent-presence",
      if open { 1_f32 } else { 0. },
      Transition::new(Duration::from_millis(160)).easing(ACCENT_EASE),
      window,
      cx,
    )
    .clamp(0., 1.);
    let swatch = div()
      .id("custom-accent")
      .size_full()
      .child(img(WHEEL.clone()).size_full().rounded_full())
      .when(!self.passive_body, |swatch| {
        swatch
          .pointer_motion(window, cx)
          .role(Role::RadioButton)
          .aria_label("Custom accent")
          .aria_toggled(if selected {
            gpui::Toggled::True
          } else {
            gpui::Toggled::False
          })
          .aria_expanded(open)
          .tab_index(0)
          .cursor_pointer()
          .on_click(cx.listener(|view, _, _, cx| {
            let picker = &mut view.appearance_preview.picker;
            if !picker.dismiss() {
              picker.open = true;
              view.accent = Accent::Preset(picker.color.hex());
              cx.emit(super::super::Changed);
            }
            cx.notify();
          }))
      });
    let container = div()
      .absolute()
      .right(px(RING_PAD))
      .top(px(RING_PAD))
      .size(px(SWATCH_SIZE))
      .child(swatch);
    if self.passive_body || (!open && progress <= 0.) {
      return container;
    }
    let trigger = Rc::new(Cell::new(None::<Bounds<Pixels>>));
    let hit = trigger.clone();
    let color = picker.color;
    let field_bounds = Rc::new(Cell::new(None::<Bounds<Pixels>>));
    let down = field_bounds.clone();
    let drag = field_bounds.clone();
    let scale = 0.96 + 0.04 * progress;
    let handle = div()
      .absolute()
      .left(relative(color.hue / 360.))
      .top(relative(1. - color.saturation))
      .ml(px(-12.))
      .mt(px(-12.))
      .size(px(24.))
      .rounded_full()
      .border(px(3.))
      .border_color(rgb(0xffffff))
      .bg(rgb(color.hex()))
      .shadow(vec![BoxShadow {
        color: rgba(0x00000073).into(),
        offset: point(px(0.), px(2.)),
        blur_radius: px(6.),
        spread_radius: px(0.),
        inset: false,
      }]);
    let field = div()
      .on_children_prepainted(move |bounds, _, _| field_bounds.set(bounds.first().copied()))
      .id("accent-hue")
      .role(Role::Slider)
      .aria_label("Hue")
      .aria_min_numeric_value(0.)
      .aria_max_numeric_value(360.)
      .aria_numeric_value(color.hue.round() as f64)
      .aria_value(format!("#{:06X}", color.hex()))
      .w_full()
      .h(px(116. * scale))
      .relative()
      .child(img(FIELD.clone()).size_full().rounded(px(10.)))
      .child(handle)
      .when(open, |field| {
        field
          .tab_index(0)
          .cursor(CursorStyle::Crosshair)
          .on_mouse_down(
            MouseButton::Left,
            cx.listener(move |view, event: &MouseDownEvent, _, cx| {
              if let Some(bounds) = down.get() {
                view.appearance_preview.picker.dragging = true;
                view.update_accent_at(event.position, bounds, cx);
              }
            }),
          )
          .on_mouse_move(cx.listener(move |view, event: &MouseMoveEvent, _, cx| {
            if view.appearance_preview.picker.dragging
              && let Some(bounds) = drag.get()
            {
              view.update_accent_at(event.position, bounds, cx);
            }
          }))
          .on_mouse_up(
            MouseButton::Left,
            cx.listener(|view, _, _, _| view.appearance_preview.picker.dragging = false),
          )
          .on_mouse_up_out(
            MouseButton::Left,
            cx.listener(|view, _, _, _| view.appearance_preview.picker.dragging = false),
          )
          .on_key_down(cx.listener(|view, event: &KeyDownEvent, _, cx| {
            let color = &mut view.appearance_preview.picker.color;
            if color.step(&event.keystroke.key, event.keystroke.modifiers.shift) {
              view.accent = Accent::Preset(color.hex());
              cx.emit(super::super::Changed);
              cx.stop_propagation();
              cx.notify();
            }
          }))
      });
    let popup = div()
      .id("accent-field")
      .role(Role::Dialog)
      .aria_label("Custom accent")
      .w(px(216. * scale))
      .p(px(14. * scale))
      .rounded(px(14.))
      .bg(rgb(if self.colors.dark { 0x1a1a1a } else { 0xdedee3 }))
      .shadow(vec![BoxShadow {
        color: rgba(0x00000059).into(),
        offset: point(px(0.), px(12.)),
        blur_radius: px(32.),
        spread_radius: px(0.),
        inset: false,
      }])
      .opacity(progress)
      .child(field)
      .when(open, |popup| {
        popup.occlude().on_mouse_down_out(cx.listener(
          move |view, event: &MouseDownEvent, _, cx| {
            if !hit
              .get()
              .is_some_and(|bounds| bounds.contains(&event.position))
              && view.appearance_preview.dismiss()
            {
              cx.notify();
            }
          },
        ))
      });
    container
      .on_children_prepainted(move |bounds, _, _| trigger.set(bounds.first().copied()))
      .child(
        deferred(
          anchored()
            .position_mode(AnchoredPositionMode::Local)
            .attach(
              Bounds::new(
                point(px(0.), px(0.)),
                size(px(SWATCH_SIZE), px(SWATCH_SIZE)),
              ),
              Anchor::BottomRight,
            )
            .anchor(Anchor::TopRight)
            .offset(point(px(RING_PAD), px(10. - (1. - progress) * 4.)))
            .snap_to_window_with_margin(px(8.))
            .child(popup),
        )
        .priority(2),
      )
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn matches_color_field_defaults_and_clamps_pointer_input() {
    assert_eq!(Picker::default().color.hex(), 0xff7a59);
    let bounds = Bounds::new(point(px(12.), px(24.)), size(px(188.), px(116.)));
    assert_eq!(
      Color::from_point(point(px(106.), px(24.)), bounds).hex(),
      0x00ffff
    );
    assert_eq!(
      Color::from_point(point(px(-1.), px(170.)), bounds).hex(),
      0xffffff
    );
    assert_eq!(
      Color::from_point(point(px(300.), px(0.)), bounds).hex(),
      0xff0000
    );
  }

  #[test]
  fn arrow_keys_wrap_hue_and_clamp_saturation() {
    let mut color = Color {
      hue: 0.,
      saturation: 1.,
    };
    assert!(color.step("left", false));
    assert_eq!(color.hue, 354.);
    assert!(color.step("right", true));
    assert_eq!(color.hue, 14.);
    assert!(color.step("up", true));
    assert_eq!(color.saturation, 1.);
    assert!(color.step("down", true));
    assert_eq!(color.saturation, 0.9);
    assert!(!color.step("escape", false));
  }
}

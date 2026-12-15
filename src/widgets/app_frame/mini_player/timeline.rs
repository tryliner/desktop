use std::{
  cell::Cell,
  rc::Rc,
  sync::{Arc, LazyLock},
  time::Duration,
};

use gpui::{
  App, Bounds, Div, FocusHandle, FontFeatures, MouseButton, MouseMoveEvent, Pixels, Rgba, Role,
  Stateful, Window, canvas, div, prelude::*, px, relative, rgb,
};
use gpui_base::motion::{Easing, spring, transition};

use crate::shared::{
  motion::{color_transition, physics_spring, smooth},
  ui::PageContext,
};

pub(super) type Seek = Rc<dyn Fn(u64, &mut App)>;
pub(super) type SetFraction = Rc<dyn Fn(f32, &mut App)>;

#[derive(Clone, Copy)]
pub(super) enum Drag {
  OnRelease,
  Live,
}

pub(super) struct Scrubber {
  bounds: Cell<Bounds<Pixels>>,
  preview: Cell<Option<f32>>,
  hovered: Cell<bool>,
  focus: FocusHandle,
}

impl Scrubber {
  pub(super) fn shared(id: &'static str, window: &mut Window, cx: &mut App) -> Rc<Self> {
    window
      .use_keyed_state(id, cx, |_, cx| {
        Rc::new(Self {
          bounds: Default::default(),
          preview: Cell::new(None),
          hovered: Cell::new(false),
          focus: cx.focus_handle(),
        })
      })
      .read(cx)
      .clone()
  }

  pub(super) fn preview(&self, enabled: bool) -> Option<f32> {
    if !enabled {
      self.preview.set(None);
    }
    self.preview.get()
  }

  pub(super) fn hover(&self, active: bool, window: &mut Window) {
    self.hovered.set(active);
    window.refresh();
  }
}

pub(super) struct Rail {
  pub id: &'static str,
  pub label: &'static str,
  pub height: f32,
  pub value: f32,
  pub target: f32,
  pub scale: f64,
  pub arrow_step: f32,
  pub drag: Drag,
  pub on_change: Option<SetFraction>,
  pub page: PageContext,
}

fn fraction(bounds: Bounds<Pixels>, x: Pixels) -> Option<f32> {
  (bounds.size.width > px(0.)).then(|| ((x - bounds.left()) / bounds.size.width).clamp(0., 1.))
}

fn key_fraction(current: f32, step: f32, key: &str, drag: Drag) -> Option<f32> {
  let next = match (key, drag) {
    ("right", _) | ("up", Drag::Live) => current + step,
    ("left", _) | ("down", Drag::Live) => current - step,
    ("home", _) => 0.,
    ("end", _) => 1.,
    _ => return None,
  };
  Some(next.clamp(0., 1.))
}

impl Rail {
  pub(super) fn render(
    self,
    state: Rc<Scrubber>,
    window: &mut Window,
    cx: &mut App,
  ) -> Stateful<Div> {
    let Self {
      id,
      label,
      height,
      value,
      target,
      scale,
      arrow_step,
      drag,
      on_change,
      page,
    } = self;
    let preview = state.preview(on_change.is_some());
    let active = on_change.is_some() && (state.hovered.get() || preview.is_some());
    let active_track = if page.dark() { 0.34 } else { 0.18 };
    let idle_track = if page.dark() { 0.18 } else { 0.10 };
    let base_ink = rgb(if page.dark() { 0xffffff } else { 0 });
    let spring_policy = physics_spring(400., 30., 0.8);
    let height_px = spring(
      (id, "rail-height"),
      px(if active { 6. } else { 4. }),
      spring_policy,
      window,
      cx,
    );
    let bg = color_transition(
      (id, "rail-background"),
      Rgba {
        a: if active { active_track } else { idle_track },
        ..base_ink
      },
      Duration::from_millis(150),
      Easing::EaseOut,
      window,
      cx,
    );
    let animate_fill = matches!(drag, Drag::OnRelease) && preview.is_none();
    // A zero-time update during drag also synchronizes the transition's last value.
    let fill = transition(
      (id, "rail-fill"),
      target,
      smooth(if animate_fill {
        Duration::from_millis(600)
      } else {
        Duration::ZERO
      }),
      window,
      cx,
    )
    .clamp(0., 1.);
    let accent = if page.dark() {
      page.accent.fill
    } else {
      page.accent.text
    };
    let measured = state.clone();
    let track = div()
      .relative()
      .w_full()
      .h(height_px)
      .rounded_full()
      .overflow_hidden()
      .bg(bg)
      .child(
        canvas(
          move |bounds, _, _| measured.bounds.set(bounds),
          |_, _, _, _| {},
        )
        .absolute()
        .inset_0(),
      )
      .child(
        div()
          .absolute()
          .top_0()
          .left(relative(fill - 1.))
          .size_full()
          .rounded_full()
          .bg(accent),
      );
    let rail = div()
      .id(id)
      .relative()
      .w_full()
      .h(px(height))
      .flex()
      .items_center()
      .child(track);
    let Some(change) = on_change else {
      return rail;
    };

    let press = state.clone();
    let press_change = change.clone();
    let release = state.clone();
    let release_change = change.clone();
    let key_state = state.clone();
    let focus = state.focus.clone();
    let rail = rail
      .cursor_pointer()
      .track_focus(&focus)
      .tab_index(0)
      .role(Role::Slider)
      .aria_label(label)
      .aria_min_numeric_value(0.)
      .aria_max_numeric_value(scale)
      .aria_numeric_value({
        let numeric = f64::from(value) * scale;
        if matches!(drag, Drag::Live) {
          numeric.round()
        } else {
          numeric
        }
      })
      .aria_numeric_value_step(f64::from(arrow_step) * scale)
      .on_mouse_down(MouseButton::Left, move |event, window, cx| {
        let Some(next) = fraction(press.bounds.get(), event.position.x) else {
          return;
        };
        press.focus.focus(window, cx);
        window.prevent_default();
        cx.stop_propagation();
        press.preview.set(Some(next));
        if matches!(drag, Drag::Live) {
          press_change(next, cx);
        }
        window.refresh();
      })
      .on_key_down(move |event, window, cx| {
        let key = event.keystroke.key.as_str();
        if key == "escape" && key_state.preview.take().is_some() {
          window.refresh();
        } else if let Some(next) = key_fraction(value, arrow_step, key, drag) {
          change(next, cx);
        } else {
          return;
        }
        window.prevent_default();
        cx.stop_propagation();
      });
    // Capture releases even when down and up land in the same display frame.
    rail.child(
      canvas(
        |_, _, _| (),
        move |_, _, window, _| {
          let moving = release.clone();
          let moving_change = release_change.clone();
          window.on_mouse_event(move |event: &MouseMoveEvent, phase, window, cx| {
            if !phase.capture() || moving.preview.get().is_none() {
              return;
            }
            if event.pressed_button == Some(MouseButton::Left) {
              if let Some(next) = fraction(moving.bounds.get(), event.position.x) {
                moving.preview.set(Some(next));
                if matches!(drag, Drag::Live) {
                  moving_change(next, cx);
                }
              }
            } else {
              moving.preview.set(None);
            }
            window.refresh();
          });
          let ending = release.clone();
          let ending_change = release_change.clone();
          window.on_mouse_event(move |event: &gpui::MouseUpEvent, phase, window, cx| {
            if phase.capture()
              && event.button == MouseButton::Left
              && ending.preview.take().is_some()
            {
              if matches!(drag, Drag::OnRelease)
                && let Some(next) = fraction(ending.bounds.get(), event.position.x)
              {
                ending_change(next, cx);
              }
              cx.stop_propagation();
              window.refresh();
            }
          });
        },
      )
      .absolute()
      .inset_0(),
    )
  }
}

static TABULAR: LazyLock<FontFeatures> =
  LazyLock::new(|| FontFeatures(Arc::new(vec![("tnum".into(), 1)])));

fn playback_fill(position_ms: u64, duration_ms: u64) -> f32 {
  if duration_ms == 0 {
    0.
  } else if position_ms >= duration_ms {
    1.
  } else {
    // Ease whole seconds during playback, but don't lose the last partial second.
    (position_ms / 1_000) as f32 * 1_000. / duration_ms as f32
  }
}

fn time(ms: u64) -> String {
  let seconds = ms / 1_000;
  format!("{}:{:02}", seconds / 60, seconds % 60)
}

fn time_label(ms: u64, elapsed: bool) -> Div {
  div()
    .flex_shrink_0()
    .w(px(36.))
    .whitespace_nowrap()
    .text_size(px(11.))
    .line_height(px(11.))
    .font_features(TABULAR.clone())
    .when(elapsed, |label| label.pr(px(8.)).text_right())
    .when(!elapsed, |label| label.pl(px(8.)))
    .child(time(ms))
}

pub(super) fn render(
  position_ms: u64,
  duration_ms: u64,
  page: PageContext,
  on_seek: Option<Seek>,
  window: &mut Window,
  cx: &mut App,
) -> Div {
  let id = "mini-player-seek";
  let state = Scrubber::shared(id, window, cx);
  let on_seek = on_seek.filter(|_| duration_ms != 0);
  let preview = state.preview(on_seek.is_some());
  let position = preview.map_or(
    if duration_ms == 0 {
      position_ms
    } else {
      position_ms.min(duration_ms)
    },
    |ratio| (f64::from(ratio) * duration_ms as f64).round() as u64,
  );
  let denominator = duration_ms.max(1) as f32;
  let fill = preview.unwrap_or_else(|| playback_fill(position, duration_ms));
  let rail = Rail {
    id,
    label: "Seek",
    height: 14.,
    value: position as f32 / denominator,
    target: fill,
    scale: duration_ms as f64,
    arrow_step: 5_000. / denominator,
    drag: Drag::OnRelease,
    on_change: on_seek.map(|seek| {
      Rc::new(move |ratio, cx: &mut App| {
        seek((f64::from(ratio) * duration_ms as f64).round() as u64, cx)
      }) as SetFraction
    }),
    page,
  }
  .render(state.clone(), window, cx);
  div().w_full().max_w(px(460.)).child(
    div()
      .id("mini-player-seek-hover")
      .w_full()
      .h(px(14.))
      .flex()
      .items_center()
      .text_color(Rgba {
        a: 0.45,
        ..rgb(if page.dark() { 0xffffff } else { 0 })
      })
      .on_hover(move |on, window, _| state.hover(*on, window))
      .child(time_label(position, true))
      .child(div().relative().flex_1().min_w_0().child(rail))
      .child(time_label(duration_ms, false)),
  )
}

#[cfg(test)]
mod tests {
  use super::*;
  use gpui::{point, size};

  #[test]
  fn seek_input_clamps_at_both_ends() {
    let bounds = Bounds::new(point(px(10.), px(4.)), size(px(100.), px(4.)));
    assert_eq!(fraction(bounds, px(-10.)), Some(0.));
    assert_eq!(fraction(bounds, px(60.)), Some(0.5));
    assert_eq!(fraction(bounds, px(145.)), Some(1.));
    assert_eq!(fraction(Bounds::default(), px(145.)), None);
    assert_eq!(key_fraction(0.01, 0.05, "left", Drag::OnRelease), Some(0.));
    assert_eq!(key_fraction(0.98, 0.05, "right", Drag::OnRelease), Some(1.));
    assert_eq!(key_fraction(0.5, 0.05, "home", Drag::OnRelease), Some(0.));
    assert_eq!(key_fraction(0.5, 0.05, "end", Drag::OnRelease), Some(1.));
    assert_eq!(key_fraction(0.5, 0.05, "up", Drag::OnRelease), None);
  }

  #[test]
  fn playback_finishes_the_last_partial_second() {
    assert_eq!(playback_fill(500, 0), 0.);
    assert_eq!(playback_fill(899, 900), 0.);
    assert_eq!(playback_fill(900, 900), 1.);
    assert_eq!(playback_fill(1_499, 1_500), 2. / 3.);
    assert_eq!(playback_fill(1_500, 1_500), 1.);
    assert_eq!(playback_fill(1_501, 1_500), 1.);
  }

  #[test]
  fn playback_times_floor_to_seconds() {
    assert_eq!(time(0), "0:00");
    assert_eq!(time(69_999), "1:09");
    assert_eq!(time(3_600_000), "60:00");
  }
}

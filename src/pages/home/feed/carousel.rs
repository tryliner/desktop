use std::time::{Duration, Instant};

use gpui::{App, Div, Entity, MouseButton, Pixels, ScrollHandle, Window, div, prelude::*, px};

use super::GUTTER;

const CAROUSEL_GLIDE: Duration = Duration::from_millis(420);

#[derive(Default)]
pub(super) struct Carousel {
  scroll: ScrollHandle,
  started: Option<(Pixels, Pixels)>,
  last_sample: Option<(Pixels, Instant)>,
  velocity_x: f32,
  glide: Option<(f32, f32, Instant)>,
  pub(super) dragged: bool,
}

impl Carousel {
  fn begin(&mut self, x: Pixels) {
    self.glide = None;
    self.started = Some((x, self.scroll.offset().x));
    self.last_sample = Some((x, Instant::now()));
    self.velocity_x = 0.;
    self.dragged = false;
  }

  fn move_to(&mut self, x: Pixels) -> bool {
    let Some((origin, start)) = self.started else {
      return false;
    };
    let delta = x - origin;
    if self.scroll.max_offset().x <= px(0.) || (!self.dragged && delta.abs() <= px(5.)) {
      return false;
    }
    let now = Instant::now();
    if let Some((prev_x, prev_at)) = self.last_sample {
      let dt = now.duration_since(prev_at).as_secs_f32();
      if dt > 0.08 {
        self.velocity_x = 0.;
      } else if dt > 0.001 {
        let inst = f32::from(x - prev_x) / dt;
        self.velocity_x = self.velocity_x * 0.55 + inst * 0.45;
      }
    }
    self.last_sample = Some((x, now));
    self.dragged = true;
    let mut offset = self.scroll.offset();
    offset.x = (start + delta).clamp(-self.scroll.max_offset().x, px(0.));
    self.scroll.set_offset(offset);
    true
  }

  fn release(&mut self) -> bool {
    let was_dragged = self.dragged;
    self.started = None;
    self.last_sample = None;
    let max_x = f32::from(self.scroll.max_offset().x);
    if !was_dragged || max_x <= 0. || self.velocity_x.abs() < 40. {
      self.velocity_x = 0.;
      return false;
    }
    let current = f32::from(self.scroll.offset().x);
    let target = (current + self.velocity_x * 0.28).clamp(-max_x, 0.);
    self.velocity_x = 0.;
    if (target - current).abs() < 1. {
      return false;
    }
    self.glide = Some((current, target, Instant::now()));
    true
  }

  fn sample(&mut self, window: &Window) {
    let Some((from, to, started)) = self.glide else {
      return;
    };
    let max_x = f32::from(self.scroll.max_offset().x);
    if max_x <= 0. {
      self.glide = None;
      return;
    }
    let t = (started.elapsed().as_secs_f32() / CAROUSEL_GLIDE.as_secs_f32()).clamp(0., 1.);
    let eased = 1. - (1. - t).powi(3);
    let mut offset = self.scroll.offset();
    offset.x = px((from + (to - from) * eased).clamp(-max_x, 0.));
    self.scroll.set_offset(offset);
    if t < 1. {
      window.request_animation_frame();
    } else {
      self.glide = None;
    }
  }
}

pub(super) fn horizontal(
  title: &'static str,
  gap: f32,
  active: bool,
  window: &mut Window,
  cx: &mut App,
) -> (gpui::Stateful<Div>, Entity<Carousel>) {
  let state = window.use_keyed_state(format!("home-carousel-state-{title}"), cx, |_, _| {
    Carousel::default()
  });
  state.update(cx, |state, _| state.sample(window));
  let dragging = state.read(cx).started.is_some();
  let scroll = state.read(cx).scroll.clone();
  let press = state.clone();
  let motion = state.clone();
  let end = state.clone();
  let cancel = state.clone();
  let row = div()
    .id(format!("home-carousel-{title}"))
    .w_full()
    .min_w_0()
    .flex()
    .gap(px(28.))
    .mt(px(gap))
    .px(px(GUTTER))
    .pb(px(2.))
    .overflow_hidden()
    .track_scroll(&scroll)
    .when(active, |row| {
      row
        .cursor(if dragging {
          gpui::CursorStyle::ClosedHand
        } else {
          gpui::CursorStyle::OpenHand
        })
        .on_mouse_down(MouseButton::Left, move |event, _, cx| {
          press.update(cx, |state, _| state.begin(event.position.x));
        })
        .on_mouse_move(move |event, _, cx| {
          if event.dragging() {
            motion.update(cx, |state, cx| {
              if state.move_to(event.position.x) {
                cx.notify();
              }
            });
          }
        })
        .on_mouse_up(MouseButton::Left, move |_, _, cx| {
          end.update(cx, |state, cx| {
            if state.release() {
              cx.notify();
            }
          });
        })
        .on_mouse_up_out(MouseButton::Left, move |_, _, cx| {
          cancel.update(cx, |state, cx| {
            if state.release() {
              cx.notify();
            }
          });
        })
    });
  (row, state)
}

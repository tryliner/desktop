use std::time::Duration;

use gpui::{App, Bounds, Pixels, SpringConfig, Window, point, size};
use gpui_base::{
  animation::cubic_bezier,
  motion::{ReducedMotion, Spring, Transition, spring, transition},
};

use super::Frame;

/// A surface and its contents have separate clocks. Only the background
/// changes bounds, so input, labels and hit areas never stretch.
pub struct Morph {
  pub bounds: Bounds<Pixels>,
  pub opacity: f32,
  pub content: Frame,
}

impl Morph {
  pub fn popup(
    id: &'static str,
    origin: Bounds<Pixels>,
    target: Bounds<Pixels>,
    open: bool,
    window: &mut Window,
    cx: &mut App,
  ) -> Self {
    let bounds = if open || cx.reduce_motion() {
      target
    } else {
      origin
    };
    let alpha = if open { 1_f32 } else { 0. };
    let fade = if cx.reduce_motion() {
      Transition::new(Duration::from_millis(180))
    } else if open {
      Transition::new(Duration::from_millis(80))
    } else {
      Transition::new(Duration::from_millis(100)).delay(Duration::from_millis(120))
    };
    let reveal = if open {
      Transition::new(Duration::from_millis(160))
        .delay(Duration::from_millis(70))
        .ease(cubic_bezier(0., 0., 0.58, 1.))
    } else {
      Transition::new(Duration::from_millis(80)).ease(cubic_bezier(0.42, 0., 1., 1.))
    };
    let opacity = transition(
      (id, "background"),
      alpha,
      fade.reduced_motion(ReducedMotion::Continue),
      window,
      cx,
    );
    let focus = if cx.reduce_motion() {
      opacity
    } else {
      transition((id, "content"), alpha, reveal, window, cx)
    };
    let (frequency, damping) = SpringConfig::new(520., 41., 0.8).canonical();
    let spring_policy = Spring::new(Duration::from_secs_f32(std::f32::consts::TAU / frequency))
      .with_damping(damping)
      .with_epsilon(0.25)
      .with_travel(open || opacity > 0.);
    let mut animate = |channel: &'static str, value: Pixels| {
      spring((id, channel), value, spring_policy, window, cx)
    };
    Self {
      bounds: Bounds::new(
        point(animate("x", bounds.origin.x), animate("y", bounds.origin.y)),
        size(
          animate("width", bounds.size.width),
          animate("height", bounds.size.height),
        ),
      ),
      opacity,
      content: Frame {
        opacity: focus,
        blur: if cx.reduce_motion() { 0. } else { 1. - focus },
        ..Frame::VISIBLE
      },
    }
  }
}

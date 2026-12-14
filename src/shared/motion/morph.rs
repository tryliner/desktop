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

/// A pair of clipped lines driven by one reversible timeline. At zero the
/// upper line is at rest. At one the lower line occupies the same baseline.
pub struct TextSwitch {
  pub upper: Frame,
  pub lower: Frame,
}

impl TextSwitch {
  pub fn sample(id: &'static str, filled: bool, window: &mut Window, cx: &mut App) -> Self {
    let progress = transition(
      id,
      if filled { 1_f32 } else { 0. },
      Transition::new(Duration::from_millis(190)).ease(cubic_bezier(0.32, 0., 0.32, 1.)),
      window,
      cx,
    );
    Self::at(progress)
  }

  fn at(progress: f32) -> Self {
    let line = |distance: f32| Frame {
      y: distance * 31.,
      opacity: 1. - distance.abs(),
      blur: (distance.abs() * 1.6).min(1.),
      ..Frame::VISIBLE
    };
    Self {
      upper: line(-progress),
      lower: line(1. - progress),
    }
  }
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

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn clearing_moves_both_lines_down_and_exchanges_focus() {
    let before = TextSwitch::at(1.);
    let middle = TextSwitch::at(0.5);
    let after = TextSwitch::at(0.);
    assert_eq!(before.lower, Frame::VISIBLE);
    assert_eq!(after.upper, Frame::VISIBLE);
    assert!(before.upper.y < middle.upper.y && middle.upper.y < 0.);
    assert!(after.lower.y > middle.lower.y && middle.lower.y > 0.);
    assert_eq!(middle.upper.blur, middle.lower.blur);
    assert!(middle.upper.blur > 0.5);
    assert_eq!(middle.upper.opacity + middle.lower.opacity, 1.);
    assert_eq!(after.lower.opacity, 0.);
  }
}

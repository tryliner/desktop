use std::time::Duration;

use gpui::{App, Bounds, Pixels, Window, point, size};
use gpui_base::{
  animation::cubic_bezier,
  motion::{ReducedMotion, Spring, Transition, spring, transition},
};

use super::{Frame, physics_spring};

const POPUP_SPRING: gpui::SpringConfig = gpui::SpringConfig::new(520., 41., 0.8);
const POPUP_EPSILON: f32 = 0.0004;

/// Geometry, opacity and focus follow the same reversible spring.
#[derive(Clone, Copy)]
pub struct Morph {
  pub progress: f32,
  reduced: bool,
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
  fn spring() -> Spring {
    physics_spring(
      POPUP_SPRING.stiffness,
      POPUP_SPRING.damping,
      POPUP_SPRING.mass,
    )
  }

  pub fn popup(id: &'static str, open: bool, window: &mut Window, cx: &mut App) -> Self {
    let target = if open { 1_f32 } else { 0. };
    let reduced = cx.reduce_motion();
    let progress = if reduced {
      transition(
        (id, "opacity"),
        target,
        Transition::new(Duration::from_millis(180)).reduced_motion(ReducedMotion::Continue),
        window,
        cx,
      )
    } else {
      spring(
        id,
        target,
        Self::spring().with_epsilon(POPUP_EPSILON),
        window,
        cx,
      )
    };
    Self::at(progress, reduced)
  }

  fn at(progress: f32, reduced: bool) -> Self {
    Self {
      progress: progress.clamp(0., 1.),
      reduced,
    }
  }

  pub fn resize(
    id: &'static str,
    target: Pixels,
    travel: bool,
    window: &mut Window,
    cx: &mut App,
  ) -> Pixels {
    spring(
      id,
      target,
      Self::spring().with_epsilon(0.25).with_travel(travel),
      window,
      cx,
    )
  }

  pub fn bounds(self, from: Bounds<Pixels>, to: Bounds<Pixels>) -> Bounds<Pixels> {
    if self.reduced || self.progress == 1. {
      return to;
    }
    let mix = |a: Pixels, b: Pixels| a + (b - a) * self.progress;
    Bounds::new(
      point(mix(from.left(), to.left()), mix(from.top(), to.top())),
      size(
        mix(from.size.width, to.size.width),
        mix(from.size.height, to.size.height),
      ),
    )
  }

  pub fn frame(self) -> Frame {
    let p = self.progress;
    Frame {
      opacity: p * (2. - p),
      blur: if self.reduced { 0. } else { (1. - p).powi(2) },
      ..Frame::VISIBLE
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use gpui::px;

  #[test]
  fn popup_reveals_its_contents_as_soon_as_the_surface_moves() {
    let from = Bounds::new(point(px(10.), px(100.)), size(px(40.), px(36.)));
    let to = Bounds::new(point(px(300.), px(60.)), size(px(660.), px(54.)));
    let sample = |progress| Morph {
      progress,
      reduced: false,
    };
    assert_eq!(sample(0.).bounds(from, to), from);
    assert_eq!(sample(0.).frame().opacity, 0.);
    assert!(sample(0.01).frame().opacity > 0.);
    let half = sample(0.5);
    assert_eq!(half.bounds(from, to).origin, point(px(155.), px(80.)));
    assert_eq!(half.bounds(from, to).size, size(px(350.), px(45.)));
    assert_eq!(half.frame().opacity + half.frame().blur, 1.);
    assert_eq!(sample(1.).bounds(from, to), to);
    assert_eq!(sample(1.).frame(), Frame::VISIBLE);
    let reduced = Morph {
      reduced: true,
      ..half
    };
    assert_eq!(reduced.bounds(from, to), to);
    assert_eq!(reduced.frame().blur, 0.);
  }

  #[test]
  fn popup_geometry_and_focus_share_the_same_progress_when_reversing() {
    let from = Bounds::new(point(px(0.), px(100.)), size(px(40.), px(36.)));
    let to = Bounds::new(point(px(0.), px(0.)), size(px(660.), px(54.)));
    for progress in [0., 0.25, 0.75, 0.5, 0., -0.01, 1.01] {
      let popup = Morph::at(progress, false);
      let distance = f32::from(popup.bounds(from, to).top()) / 100.;
      assert!((0.0..=1.0).contains(&distance));
      assert!((popup.frame().blur - distance * distance).abs() < 1e-5);
      assert!((popup.frame().opacity + popup.frame().blur - 1.).abs() < 1e-5);
    }
  }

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

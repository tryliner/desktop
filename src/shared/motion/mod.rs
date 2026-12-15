//! Keyed enter/exit animation. Each layer has a single track for all its content.
mod controls;
mod feedback;
mod morph;
mod paint;
mod scroll;

pub use controls::{
  ACCENT_EASE, CONFIRM_SWAP, HEADING_SWAP, PILL_SWAP, PILL_SWAP_DOWN, ROW_DESC_SWAP, SMOOTH_EASE,
  TextSwap, color_mix, color_transition, physics_spring, repeat_progress, smooth, state_switch,
  tween_number,
};
pub use feedback::ControlMotion;
pub use morph::{Morph, TextSwitch};
pub use scroll::ScrollViewport;

use std::time::{Duration, Instant};

use gpui::{SpringConfig, SpringState};
use gpui_base::animation::cubic_bezier;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Frame {
  pub opacity: f32,
  pub y: f32,
  pub scale: f32,
  pub blur: f32,
}

impl Frame {
  pub const VISIBLE: Self = Self {
    opacity: 1.,
    y: 0.,
    scale: 1.,
    blur: 0.,
  };
}

const PAGE_START: Frame = Frame {
  opacity: 0.,
  y: 4.,
  blur: 0.75,
  ..Frame::VISIBLE
};
const PAGE_EXIT: Frame = Frame {
  opacity: 0.,
  blur: 1.,
  ..Frame::VISIBLE
};
const PAGE_ENTER_TIME: Duration = Duration::from_millis(130);
const PAGE_EXIT_TIME: Duration = Duration::from_millis(75);
const PAGE_SPRING: SpringConfig = SpringConfig::new(2704., 104., 1.);

#[derive(Clone, Copy)]
struct Sample {
  frame: Frame,
  y_velocity: f32,
}

impl Sample {
  fn still(frame: Frame) -> Self {
    Self {
      frame,
      y_velocity: 0.,
    }
  }
}

struct Track {
  from: Sample,
  current: Sample,
  start: Instant,
}

impl Track {
  fn new(frame: Frame, start: Instant) -> Self {
    let sample = Sample::still(frame);
    Self {
      from: sample,
      current: sample,
      start,
    }
  }

  fn sample(&mut self, now: Instant, exiting: bool) -> bool {
    let elapsed = now.saturating_duration_since(self.start);
    let (target, duration) = if exiting {
      (PAGE_EXIT, PAGE_EXIT_TIME)
    } else {
      (Frame::VISIBLE, PAGE_ENTER_TIME)
    };
    if elapsed >= duration || self.from.frame == target {
      self.current = Sample::still(target);
      return false;
    }

    let progress = elapsed.as_secs_f32() / duration.as_secs_f32();
    let fade = if exiting {
      cubic_bezier(0.3, 0., 0.4, 1.)(progress)
    } else {
      cubic_bezier(0.2, 0., 0.25, 1.)(progress)
    };
    // Hold the defocus through the first part of the reveal, while opacity rises.
    let focus = if exiting {
      cubic_bezier(0.18, 0.65, 0.32, 1.)(progress)
    } else {
      cubic_bezier(0.4, 0., 0.45, 1.)(progress)
    };
    let from = self.from.frame;
    let y = PAGE_SPRING.step(
      SpringState {
        position: from.y,
        velocity: self.from.y_velocity,
      },
      target.y,
      elapsed.as_secs_f32(),
    );
    self.current = Sample {
      frame: Frame {
        opacity: from.opacity + (target.opacity - from.opacity) * fade,
        blur: from.blur + (target.blur - from.blur) * focus,
        y: y.position,
        ..Frame::VISIBLE
      },
      y_velocity: y.velocity,
    };
    true
  }
}

pub struct Layer<K> {
  pub key: K,
  pub exiting: bool,
  track: Track,
}

impl<K> Layer<K> {
  pub fn frame(&self) -> Frame {
    self.track.current.frame
  }
}

pub struct Presence<K> {
  layers: Vec<Layer<K>>,
}

impl<K: Copy + Eq> Presence<K> {
  pub fn new() -> Self {
    Self { layers: Vec::new() }
  }

  pub fn layers(&self) -> &[Layer<K>] {
    &self.layers
  }

  /// Sample before retargeting so even a reversal between frames preserves velocity.
  /// The current layer is painted last and owns input.
  pub fn update(&mut self, target: K, now: Instant, reduce_motion: bool) -> bool {
    let immediate = self.layers.is_empty() || reduce_motion;
    if immediate {
      self.layers.clear();
    }

    let mut running = false;
    self.layers.retain_mut(|layer| {
      let active = layer.track.sample(now, layer.exiting);
      if layer.exiting && !active {
        return false;
      }
      let exiting = layer.key != target;
      if layer.exiting != exiting {
        layer.exiting = exiting;
        layer.track.from = layer.track.current;
        layer.track.start = now;
        running = true;
      }
      running |= active;
      true
    });

    if let Some(index) = self.layers.iter().position(|layer| layer.key == target) {
      self.layers[index..].rotate_left(1);
    } else {
      let initial = if immediate {
        Frame::VISIBLE
      } else {
        PAGE_START
      };
      self.layers.push(Layer {
        key: target,
        exiting: false,
        track: Track::new(initial, now),
      });
      running |= !immediate;
    }
    running
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn pages_crossfade_without_resizing_or_overshoot() {
    let mut pages = Presence::new();
    let start = Instant::now();
    assert!(!pages.update("home", start, false));
    assert_eq!(pages.layers()[0].frame(), Frame::VISIBLE);
    assert!(pages.update("library", start, false));
    let mut previous = pages.layers()[1].frame();
    assert_eq!(previous, PAGE_START);
    for ms in 1..=PAGE_ENTER_TIME.as_millis() as u64 {
      let elapsed = Duration::from_millis(ms);
      let moving = pages.update("library", start + elapsed, false);
      assert_eq!(moving, elapsed < PAGE_ENTER_TIME);
      if elapsed < PAGE_EXIT_TIME {
        let old = &pages.layers()[0];
        assert!(old.exiting);
        assert_eq!(old.frame().y, 0.);
        assert_eq!(old.frame().scale, 1.);
      } else {
        assert_eq!(pages.layers().len(), 1);
      }
      let frame = pages.layers().last().unwrap().frame();
      assert_eq!(frame.scale, 1.);
      assert!((0.0..=previous.y).contains(&frame.y));
      assert!(frame.opacity >= previous.opacity);
      assert!(frame.blur <= previous.blur);
      previous = frame;
    }
    assert_eq!(previous, Frame::VISIBLE);
  }

  #[test]
  fn reversing_between_frames_keeps_position_and_momentum() {
    let mut pages = Presence::new();
    let start = Instant::now();
    pages.update(1, start, false);
    pages.update(2, start, false);
    let reverse = start + Duration::from_millis(45);
    pages.update(1, reverse, false);
    assert_eq!(pages.layers()[1].key, 1);
    assert_eq!(pages.layers().len(), 2);
    let y = pages.layers()[0].frame().y;
    assert!(y > 0. && y < PAGE_START.y);
    pages.update(1, reverse + Duration::from_millis(1), false);
    assert!(pages.layers()[0].frame().y < y);
    assert!(!pages.update(1, reverse + Duration::from_secs(2), false));
    assert_eq!(pages.layers().len(), 1);
    assert_eq!(pages.layers()[0].frame(), Frame::VISIBLE);
  }

  #[test]
  fn sampling_is_independent_of_refresh_rate() {
    let start = Instant::now();
    let sample = |hz: u32| {
      let mut pages = Presence::new();
      pages.update(1, start, false);
      pages.update(2, start, false);
      for tick in 1..=hz / 8 {
        pages.update(
          2,
          start + Duration::from_secs_f64(tick as f64 / hz as f64),
          false,
        );
      }
      pages.update(2, start + Duration::from_millis(125), false);
      pages.layers().last().unwrap().frame()
    };
    assert_eq!(sample(60), sample(120));
    assert_eq!(sample(60), sample(144));
  }

  #[test]
  fn reduced_motion_finishes_a_page_change_without_retaining_old_layers() {
    let mut pages = Presence::new();
    let now = Instant::now();
    pages.update(1, now, false);
    assert!(pages.update(2, now, false));
    assert!(!pages.update(3, now + Duration::from_millis(12), true));
    assert_eq!(pages.layers().len(), 1);
    let current = &pages.layers()[0];
    assert_eq!(current.key, 3);
    assert_eq!(current.frame(), Frame::VISIBLE);
    assert!(!pages.update(3, now + PAGE_ENTER_TIME, false));
  }
}

//! Keyed enter/exit animation. Each layer has a single track for all its content.
mod controls;
mod feedback;
mod morph;
mod paint;

pub use controls::{
  ACCENT_EASE, CONFIRM_SWAP, PILL_SWAP, ROW_DESC_SWAP, SMOOTH_EASE, SWITCH_EASE, TextSwap,
  color_transition, physics_spring, repeat_progress, smooth, tween_number,
};
pub use feedback::ControlMotion;
pub use morph::{Morph, TextSwitch};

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

#[derive(Clone, Copy)]
pub enum Preset {
  Page,
  Popup { travel: f32 },
}

impl Preset {
  pub const fn initial(self) -> Frame {
    match self {
      Self::Page => PAGE_START,
      Self::Popup { travel } => Frame {
        opacity: 0.,
        blur: 1.,
        y: travel,
        ..Frame::VISIBLE
      },
    }
  }
}

pub const PAGE: Preset = Preset::Page;
pub const DIALOG: Preset = Preset::Popup { travel: 10. };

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
  scale_velocity: f32,
}

impl Sample {
  fn still(frame: Frame) -> Self {
    Self {
      frame,
      y_velocity: 0.,
      scale_velocity: 0.,
    }
  }
}

struct Track {
  from: Sample,
  current: Sample,
  start: Instant,
  progress: SpringState,
}

impl Track {
  fn new(frame: Frame, start: Instant) -> Self {
    let sample = Sample::still(frame);
    Self {
      from: sample,
      current: sample,
      start,
      progress: SpringState {
        position: frame.opacity,
        velocity: 0.,
      },
    }
  }

  fn sample(&mut self, now: Instant, preset: Preset, exiting: bool) -> bool {
    let elapsed = now.saturating_duration_since(self.start);
    // Search and Settings share a single normalized spring for travel, fade
    // and focus. Presence retains the outgoing layers across rapid reversals.
    if let Preset::Popup { travel } = preset {
      let target = if exiting { 0. } else { 1. };
      if self.progress.position == target && self.progress.velocity == 0. {
        return false;
      }
      let next = morph::POPUP_SPRING.step(self.progress, target, elapsed.as_secs_f32());
      self.start = now;
      if morph::POPUP_SPRING.is_settled(next, target, morph::POPUP_EPSILON) {
        self.progress = SpringState {
          position: target,
          velocity: 0.,
        };
        self.current = Sample::still(if exiting {
          preset.initial()
        } else {
          Frame::VISIBLE
        });
        return false;
      }
      self.progress = next;
      let popup = Morph::at(next.position, false);
      self.current = Sample::still(Frame {
        y: travel * (1. - popup.progress),
        ..popup.frame()
      });
      return true;
    }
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
    let spring = |position, velocity, target| {
      PAGE_SPRING.step(
        SpringState { position, velocity },
        target,
        elapsed.as_secs_f32(),
      )
    };
    let from = self.from.frame;
    let y = spring(from.y, self.from.y_velocity, target.y);
    let scale = spring(from.scale, self.from.scale_velocity, target.scale);
    self.current = Sample {
      frame: Frame {
        opacity: from.opacity + (target.opacity - from.opacity) * fade,
        blur: from.blur + (target.blur - from.blur) * focus,
        y: y.position,
        scale: scale.position,
      },
      y_velocity: y.velocity,
      scale_velocity: scale.velocity,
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

  /// Two headings share one baseline. Unlike a single popup, each must
  /// fade out early enough not to leave lettering under its replacement.
  pub fn popup_heading(&self) -> Option<Frame> {
    let opacity = self.track.progress.position.clamp(0., 1.).powi(2);
    (opacity >= 1. / 255.).then(|| Frame {
      opacity,
      ..self.frame()
    })
  }
}

pub struct Presence<K> {
  preset: Preset,
  mounted: bool,
  layers: Vec<Layer<K>>,
}

impl<K: Copy + Eq> Presence<K> {
  pub fn new(preset: Preset) -> Self {
    Self {
      preset,
      mounted: false,
      layers: Vec::new(),
    }
  }

  pub fn layers(&self) -> &[Layer<K>] {
    &self.layers
  }

  /// Sample before retargeting so even a reversal between frames preserves velocity.
  /// The current layer is painted last and owns input. None exits all layers.
  pub fn update(&mut self, target: Option<K>, now: Instant, reduce_motion: bool) -> bool {
    let immediate = !self.mounted || reduce_motion;
    self.mounted = true;
    if immediate {
      self.layers.clear();
    }

    let mut running = false;
    self.layers.retain_mut(|layer| {
      let active = layer.track.sample(now, self.preset, layer.exiting);
      if layer.exiting && !active {
        return false;
      }
      let exiting = Some(layer.key) != target;
      if layer.exiting != exiting {
        layer.exiting = exiting;
        layer.track.from = layer.track.current;
        layer.track.start = now;
        running = true;
      }
      running |= active;
      true
    });

    if let Some(key) = target {
      if let Some(index) = self.layers.iter().position(|layer| layer.key == key) {
        self.layers[index..].rotate_left(1);
      } else {
        let initial = if immediate {
          Frame::VISIBLE
        } else {
          self.preset.initial()
        };
        self.layers.push(Layer {
          key,
          exiting: false,
          track: Track::new(initial, now),
        });
        running |= !immediate;
      }
    }
    running
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn pages_crossfade_without_resizing_or_overshoot() {
    let mut pages = Presence::new(PAGE);
    let start = Instant::now();
    assert!(!pages.update(Some("home"), start, false));
    assert_eq!(pages.layers()[0].frame(), Frame::VISIBLE);
    assert!(pages.update(Some("library"), start, false));
    let mut previous = pages.layers()[1].frame();
    assert_eq!(previous, PAGE_START);
    for ms in 1..=PAGE_ENTER_TIME.as_millis() as u64 {
      let elapsed = Duration::from_millis(ms);
      let moving = pages.update(Some("library"), start + elapsed, false);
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
    let mut pages = Presence::new(PAGE);
    let start = Instant::now();
    pages.update(Some(1), start, false);
    pages.update(Some(2), start, false);
    let reverse = start + Duration::from_millis(45);
    pages.update(Some(1), reverse, false);
    assert_eq!(pages.layers()[1].key, 1);
    assert_eq!(pages.layers().len(), 2);
    let y = pages.layers()[0].frame().y;
    assert!(y > 0. && y < PAGE_START.y);
    pages.update(Some(1), reverse + Duration::from_millis(1), false);
    assert!(pages.layers()[0].frame().y < y);
    assert!(!pages.update(Some(1), reverse + Duration::from_secs(2), false));
    assert_eq!(pages.layers().len(), 1);
    assert_eq!(pages.layers()[0].frame(), Frame::VISIBLE);
  }

  #[test]
  fn sampling_is_independent_of_refresh_rate() {
    let start = Instant::now();
    let sample = |hz: u32| {
      let mut pages = Presence::new(PAGE);
      pages.update(Some(1), start, false);
      pages.update(Some(2), start, false);
      for tick in 1..=hz / 8 {
        pages.update(
          Some(2),
          start + Duration::from_secs_f64(tick as f64 / hz as f64),
          false,
        );
      }
      pages.update(Some(2), start + Duration::from_millis(125), false);
      pages.layers().last().unwrap().frame()
    };
    assert_eq!(sample(60), sample(120));
    assert_eq!(sample(60), sample(144));
  }

  #[test]
  fn popup_uses_search_progress_on_both_sides_of_a_refresh_boundary() {
    for hz in [60, 120, 144] {
      let mut popup = Presence::new(DIALOG);
      let start = Instant::now();
      popup.update(None, start, false);
      popup.update(Some(()), start, false);
      for tick in 1..=hz {
        let elapsed = Duration::from_secs_f64(tick as f64 / hz as f64);
        let moving = popup.update(Some(()), start + elapsed, false);
        let expected = morph::POPUP_SPRING.step(
          SpringState {
            position: 0.,
            velocity: 0.,
          },
          1.,
          elapsed.as_secs_f32(),
        );
        let settled = morph::POPUP_SPRING.is_settled(expected, 1., morph::POPUP_EPSILON);
        assert_eq!(moving, !settled);
        let frame = popup.layers()[0].frame();
        if settled {
          assert_eq!(frame, Frame::VISIBLE);
        } else {
          let search = Morph::at(expected.position, false);
          assert!((frame.opacity - search.frame().opacity).abs() < 0.00001);
          assert!((frame.y - 10. * (1. - search.progress)).abs() < 0.0001);
        }
      }
    }
  }

  #[test]
  fn dialog_can_be_dismissed_mid_entry_or_finished_immediately() {
    let mut dialog = Presence::new(DIALOG);
    let start = Instant::now();
    assert!(!dialog.update(None, start, false));
    assert!(dialog.update(Some(()), start, false));
    let dismiss = start + Duration::from_millis(80);
    assert!(dialog.update(None, dismiss, false));
    assert!(dialog.layers()[0].exiting);
    assert!(!dialog.update(None, dismiss + Duration::from_millis(600), false));
    assert!(dialog.layers().is_empty());
    assert!(dialog.update(Some(()), dismiss + Duration::from_secs(1), false));
    assert!(!dialog.update(Some(()), dismiss + Duration::from_secs(1), true));
    assert_eq!(dialog.layers()[0].frame(), Frame::VISIBLE);
    assert!(!dialog.update(None, dismiss + Duration::from_secs(1), true));
    assert!(dialog.layers().is_empty());
  }
}

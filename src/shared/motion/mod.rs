//! Keyed enter/exit animation. All tracks in a frame share a monotonic timestamp.
mod morph;
mod paint;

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
  const VISIBLE: Self = Self {
    opacity: 1.,
    y: 0.,
    scale: 1.,
    blur: 0.,
  };
}

#[derive(Clone, Copy)]
pub struct Preset {
  pub initial: Frame,
  pub exit: Frame,
  pub enter_delay: Duration,
  pub enter_duration: Duration,
  pub exit_duration: Duration,
  pub stagger: Duration,
  pub spring: SpringConfig,
}

pub const PAGE: Preset = Preset {
  initial: Frame {
    opacity: 0.,
    y: 8.,
    scale: 0.94,
    blur: 1.,
  },
  exit: Frame {
    opacity: 0.,
    y: -4.,
    scale: 0.965,
    blur: 1.,
  },
  enter_delay: Duration::from_millis(16),
  enter_duration: Duration::from_millis(200),
  exit_duration: Duration::from_millis(120),
  stagger: Duration::from_millis(16),
  spring: SpringConfig::new(560., 37., 0.8),
};

pub const DIALOG: Preset = Preset {
  initial: Frame {
    opacity: 0.,
    y: 10.,
    scale: 0.96,
    blur: 0.,
  },
  exit: Frame {
    opacity: 0.,
    y: 4.,
    scale: 0.98,
    blur: 0.,
  },
  enter_delay: Duration::ZERO,
  enter_duration: Duration::from_millis(180),
  exit_duration: Duration::from_millis(110),
  stagger: Duration::ZERO,
  spring: SpringConfig::new(740., 42., 0.8),
};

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

  fn sample(&mut self, now: Instant, preset: Preset, exiting: bool) -> bool {
    let elapsed = now.saturating_duration_since(self.start);
    let (target, duration) = if exiting {
      (preset.exit, preset.exit_duration)
    } else {
      (Frame::VISIBLE, preset.enter_duration)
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
      preset.spring.step(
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
  tracks: Vec<Track>,
}

impl<K> Layer<K> {
  pub fn frame(&self, index: usize) -> Frame {
    self.tracks[index].current.frame
  }

  fn sample(&mut self, now: Instant, preset: Preset) -> bool {
    let mut running = false;
    for track in &mut self.tracks {
      running |= track.sample(now, preset, self.exiting);
    }
    running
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
  pub fn update(
    &mut self,
    target: Option<K>,
    groups: usize,
    now: Instant,
    reduce_motion: bool,
  ) -> bool {
    let immediate = !self.mounted || reduce_motion;
    self.mounted = true;
    if immediate {
      self.layers.clear();
    }

    let mut running = false;
    self.layers.retain_mut(|layer| {
      let active = layer.sample(now, self.preset);
      if layer.exiting && !active {
        return false;
      }
      let exiting = Some(layer.key) != target;
      if layer.exiting != exiting {
        layer.exiting = exiting;
        for track in &mut layer.tracks {
          track.from = track.current;
          track.start = now;
        }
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
          self.preset.initial
        };
        let start = now + self.preset.enter_delay;
        let tracks = (0..groups)
          .map(|index| Track::new(initial, start + self.preset.stagger * index as u32))
          .collect();
        self.layers.push(Layer {
          key,
          exiting: false,
          tracks,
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
  fn pages_overlap_then_release_the_outgoing_layer() {
    let mut pages = Presence::new(PAGE);
    let start = Instant::now();
    assert!(!pages.update(Some("home"), 1, start, false));
    assert_eq!(pages.layers()[0].frame(0), Frame::VISIBLE);
    assert!(pages.update(Some("library"), 4, start, false));
    assert!(pages.update(Some("library"), 4, start + Duration::from_millis(60), false));
    let old = &pages.layers()[0];
    let new = &pages.layers()[1];
    assert!(old.exiting && !new.exiting);
    assert!(old.frame(0).blur > 0.8 && old.frame(0).opacity > 0.);
    assert!(new.frame(0).opacity > new.frame(1).opacity);
    assert_eq!(new.frame(3), PAGE.initial);
    assert!(pages.update(Some("library"), 4, start + PAGE.exit_duration, false));
    assert_eq!(pages.layers().len(), 1);
    assert!(!pages.update(
      Some("library"),
      4,
      start + Duration::from_millis(264),
      false
    ));
    assert_eq!(pages.layers()[0].frame(3), Frame::VISIBLE);
  }

  #[test]
  fn reversing_between_frames_keeps_position_and_momentum() {
    let mut pages = Presence::new(PAGE);
    let start = Instant::now();
    pages.update(Some(1), 1, start, false);
    pages.update(Some(2), 1, start, false);
    let reverse = start + Duration::from_millis(45);
    pages.update(Some(1), 1, reverse, false);
    let returning = &pages.layers()[1];
    assert_eq!(returning.key, 1);
    assert_eq!(pages.layers().len(), 2);
    let y = returning.frame(0).y;
    assert!(y < 0.);
    pages.update(Some(1), 1, reverse + Duration::from_millis(1), false);
    assert!(pages.layers()[1].frame(0).y < y);
    assert!(!pages.update(Some(1), 1, reverse + Duration::from_secs(2), false));
    assert_eq!(pages.layers().len(), 1);
    assert_eq!(pages.layers()[0].frame(0), Frame::VISIBLE);
  }

  #[test]
  fn sampling_is_independent_of_refresh_rate() {
    let start = Instant::now();
    let sample = |hz: u32| {
      let mut pages = Presence::new(PAGE);
      pages.update(Some(1), 1, start, false);
      pages.update(Some(2), 1, start, false);
      for tick in 1..=hz / 8 {
        pages.update(
          Some(2),
          1,
          start + Duration::from_secs_f64(tick as f64 / hz as f64),
          false,
        );
      }
      pages.update(Some(2), 1, start + Duration::from_millis(125), false);
      pages.layers().last().unwrap().frame(0)
    };
    assert_eq!(sample(60), sample(120));
    assert_eq!(sample(60), sample(144));
  }

  #[test]
  fn dialog_can_be_dismissed_mid_entry_or_finished_immediately() {
    let mut dialog = Presence::new(DIALOG);
    let start = Instant::now();
    assert!(!dialog.update(None, 1, start, false));
    assert!(dialog.update(Some(()), 1, start, false));
    let dismiss = start + Duration::from_millis(80);
    assert!(dialog.update(None, 1, dismiss, false));
    assert!(dialog.layers()[0].exiting);
    assert!(!dialog.update(None, 1, dismiss + DIALOG.exit_duration, false));
    assert!(dialog.layers().is_empty());
    assert!(dialog.update(Some(()), 1, dismiss + Duration::from_secs(1), false));
    assert!(!dialog.update(Some(()), 1, dismiss + Duration::from_secs(1), true));
    assert_eq!(dialog.layers()[0].frame(0), Frame::VISIBLE);
    assert!(!dialog.update(None, 1, dismiss + Duration::from_secs(1), true));
    assert!(dialog.layers().is_empty());
  }
}

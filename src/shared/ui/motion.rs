use std::time::Instant;

use gpui::{SpringConfig, SpringState};

pub struct SpringPresence {
  config: SpringConfig,
  state: SpringState,
  target: f32,
  sampled_at: Option<Instant>,
}

impl SpringPresence {
  pub fn new(config: SpringConfig) -> Self {
    Self {
      config,
      state: SpringState::default(),
      target: 0.,
      sampled_at: None,
    }
  }

  pub fn retarget(&mut self, open: bool, now: Instant) {
    self.advance(now);
    self.target = if open { 1. } else { 0. };
  }

  pub fn sample(&mut self, now: Instant, reduce_motion: bool) -> (f32, bool) {
    self.advance(now);
    let moving = !reduce_motion
      && ((self.state.position - self.target).abs() > 0.0005 || self.state.velocity.abs() > 0.01);
    if !moving {
      self.state = SpringState {
        position: self.target,
        velocity: 0.,
      };
    }
    (self.state.position.clamp(0., 1.), moving)
  }

  fn advance(&mut self, now: Instant) {
    if let Some(previous) = self.sampled_at.replace(now) {
      self.state = self.config.step(
        self.state,
        self.target,
        now.saturating_duration_since(previous).as_secs_f32(),
      );
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::time::Duration;

  #[test]
  fn interrupted_spring_keeps_velocity_and_settles_at_the_latest_target() {
    let now = Instant::now();
    let mut spring = SpringPresence::new(SpringConfig::new(520., 41., 0.8));
    spring.retarget(true, now);
    let interrupted = now + Duration::from_millis(32);
    let (progress, moving) = spring.sample(interrupted, false);
    assert!(moving && (0. ..1.).contains(&progress));
    spring.retarget(false, interrupted);
    assert_eq!(spring.sample(interrupted, false), (progress, true));
    assert!(
      spring
        .sample(interrupted + Duration::from_millis(1), false)
        .0
        > progress
    );
    assert_eq!(
      spring.sample(now + Duration::from_secs(1), false),
      (0., false)
    );
  }

  #[test]
  fn reduced_motion_adopts_the_target_without_scheduling_frames() {
    let now = Instant::now();
    let mut spring = SpringPresence::new(SpringConfig::new(520., 41., 0.8));
    spring.retarget(true, now);
    assert_eq!(spring.sample(now, true), (1., false));
    spring.retarget(false, now);
    assert_eq!(spring.sample(now, true), (0., false));
  }
}

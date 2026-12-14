//! Settings owns the wheel target; GPUI still measures and clips the scrollable content.
use std::{
  cell::Cell,
  rc::Rc,
  time::{Duration, Instant},
};

use gpui::{
  App, Div, EntityId, Pixels, ScrollDelta, ScrollHandle, Stateful, Window, prelude::*, px,
};

use crate::shared::motion::SMOOTH_EASE;

const TRAVEL: Duration = Duration::from_millis(180);

#[derive(Clone, Copy)]
struct Travel {
  start: Instant,
  sampled: Instant,
  from: Pixels,
  target: Pixels,
}

#[derive(Default)]
struct Motion {
  travel: Cell<Option<Travel>>,
  pending: Cell<bool>,
}

#[derive(Clone, Default)]
pub(super) struct Viewport {
  pub(super) handle: ScrollHandle,
  motion: Rc<Motion>,
}

impl Viewport {
  pub(super) fn reset(&self) {
    self.cancel();
    self.handle.set_offset(Default::default());
  }

  pub(super) fn cancel(&self) {
    self.motion.travel.set(None);
    self.motion.pending.set(false);
  }

  pub(super) fn bind(&self, list: Stateful<Div>, owner: EntityId) -> Stateful<Div> {
    let scroll = self.clone();
    // Overflow::Scroll would also add GPUI's unfiltered wheel listener.
    list
      .overflow_hidden()
      .track_scroll(&self.handle)
      .on_scroll(move |event, _, cx| {
        let delta = event.delta.pixel_delta(px(super::SETTINGS_LINE_HEIGHT));
        let dy = if delta.y == px(0.) { delta.x } else { delta.y };
        if dy == px(0.) {
          return;
        }
        let direct = matches!(event.delta, ScrollDelta::Pixels(_)) || cx.reduce_motion();
        if scroll.input(
          dy,
          scroll.handle.max_offset().y,
          direct,
          cx.background_executor().now(),
        ) && !scroll.motion.pending.replace(true)
        {
          cx.notify(owner);
        }
        cx.stop_propagation();
      })
  }

  fn input(&self, dy: Pixels, max: Pixels, direct: bool, now: Instant) -> bool {
    let mut offset = self.handle.offset();
    let current = offset.y;
    let previous = self.motion.travel.take();
    let continuing = previous.filter(|run| (run.target > current) == (dy > px(0.)) && !direct);
    let base = continuing.map_or(current, |run| run.target);
    let target = (base + dy).clamp(-max, px(0.));
    if target == current {
      return false;
    }
    if direct {
      offset.y = target;
    } else {
      // Respond on the event itself. Same-direction packets add to the destination,
      // not the distance still to travel, and never postpone the first frame.
      if continuing.is_none() {
        offset.y += (target - current) * 0.1;
      }
      // Rebase at the last painted sample, not the oldest packet or a future
      // deadline. Even an uninterrupted stream of notches advances each frame.
      let start = continuing.map_or(now, |run| run.sampled);
      self.motion.travel.set(Some(Travel {
        start,
        sampled: start,
        from: offset.y,
        target,
      }));
    }
    self.handle.set_offset(offset);
    true
  }

  pub(super) fn sample(&self, window: &mut Window, cx: &App) {
    self.motion.pending.set(false);
    if self.advance(cx.background_executor().now(), cx.reduce_motion()) {
      window.request_animation_frame();
    }
  }

  fn advance(&self, now: Instant, reduced: bool) -> bool {
    let Some(mut run) = self.motion.travel.take() else {
      return false;
    };
    let elapsed = now.saturating_duration_since(run.start);
    let mut offset = self.handle.offset();
    let target = run.target.clamp(-self.handle.max_offset().y, px(0.));
    let progress = elapsed.as_secs_f32() / TRAVEL.as_secs_f32();
    if reduced || progress >= 1. {
      offset.y = target;
    } else {
      offset.y = run.from + (target - run.from) * SMOOTH_EASE.sample(progress);
      if (target - offset.y).abs() <= px(0.25) {
        offset.y = target;
      } else {
        run.target = target;
        run.sampled = now;
        self.motion.travel.set(Some(run));
      }
    }
    self.handle.set_offset(offset);
    self.motion.travel.get().is_some()
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn wheel_packets_accumulate_and_reverse_from_the_current_position() {
    let scroll = Viewport::default();
    let now = Instant::now();
    for _ in 0..6 {
      scroll.input(px(-20.), px(130.), false, now);
    }
    assert_eq!(scroll.handle.offset().y, px(-2.));
    assert_eq!(scroll.motion.travel.get().unwrap().target, px(-120.));
    scroll.input(px(-20.), px(130.), false, now);
    assert_eq!(scroll.motion.travel.get().unwrap().target, px(-130.));
    scroll.input(px(1.), px(130.), false, now);
    assert_eq!(scroll.motion.travel.get().unwrap().target, px(-1.));
    assert!(scroll.handle.offset().y > px(-2.));
    scroll.reset();
    assert_eq!(scroll.handle.offset().y, px(0.));
    assert!(!scroll.advance(now + TRAVEL, false));
  }

  #[test]
  fn direct_input_cancels_travel_and_keeps_fractional_pixels() {
    let scroll = Viewport::default();
    let now = Instant::now();
    scroll.input(px(-60.), px(130.), false, now);
    scroll.input(px(-7.75), px(130.), true, now);
    assert_eq!(scroll.handle.offset().y, px(-13.75));
    assert!(!scroll.advance(now + TRAVEL, false));
    assert!(!scroll.motion.pending.get());
    scroll.input(px(80.), px(130.), true, now);
    assert_eq!(scroll.handle.offset().y, px(0.));
  }
}

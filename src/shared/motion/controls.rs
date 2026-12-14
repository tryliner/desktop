use std::time::{Duration, Instant};

use gpui::{App, ElementId, Rgba, SharedString, SpringConfig, Window};
use gpui_base::motion::{
  Easing, Interpolate, ReducedMotion, Spring, Transition, TransitionId, transition,
};

use super::Frame;

pub const SMOOTH_EASE: Easing = Easing::CubicBezier {
  x1: 0.22,
  y1: 1.,
  x2: 0.36,
  y2: 1.,
};

pub const SWITCH_EASE: Easing = Easing::CubicBezier {
  x1: 0.34,
  y1: 1.3,
  x2: 0.64,
  y2: 1.,
};

pub const ACCENT_EASE: Easing = Easing::CubicBezier {
  x1: 0.32,
  y1: 0.72,
  x2: 0.,
  y2: 1.,
};

pub fn smooth(duration: Duration) -> Transition {
  Transition::new(duration).easing(SMOOTH_EASE)
}

pub fn physics_spring(stiffness: f32, damping: f32, mass: f32) -> Spring {
  let (frequency, ratio) = SpringConfig::new(stiffness, damping, mass).canonical();
  Spring::new(Duration::from_secs_f32(std::f32::consts::TAU / frequency)).with_damping(ratio)
}

pub fn color_mix(from: Rgba, to: Rgba, t: f32) -> Rgba {
  let mix = |a: f32, b: f32| (a + (b - a) * t).clamp(0., 1.);
  Rgba {
    r: mix(from.r, to.r),
    g: mix(from.g, to.g),
    b: mix(from.b, to.b),
    a: mix(from.a, to.a),
  }
}

#[derive(Clone, Copy, PartialEq)]
struct MixRgba(Rgba);

impl Interpolate for MixRgba {
  fn interpolate(&self, target: &Self, progress: f32) -> Self {
    Self(color_mix(self.0, target.0, progress))
  }
}

pub fn color_transition(
  id: impl Into<TransitionId>,
  target: Rgba,
  duration: Duration,
  easing: Easing,
  window: &mut Window,
  cx: &mut App,
) -> Rgba {
  transition(
    id,
    MixRgba(target),
    Transition::new(duration)
      .easing(easing)
      .reduced_motion(ReducedMotion::Continue),
    window,
    cx,
  )
  .0
}

pub fn tween_number(
  id: impl Into<TransitionId>,
  target: f32,
  window: &mut Window,
  cx: &mut App,
) -> f32 {
  transition(id, target, smooth(Duration::from_millis(700)), window, cx)
}

pub fn repeat_progress(
  id: impl Into<ElementId>,
  duration: Duration,
  easing: Easing,
  window: &mut Window,
  cx: &mut App,
) -> f32 {
  if cx.reduce_motion() || duration.is_zero() {
    return 0.5;
  }
  let now = cx.background_executor().now();
  let start = window.use_keyed_state(id.into(), cx, |_, _| now);
  let elapsed = now.saturating_duration_since(*start.read(cx)).as_secs_f32();
  let phase = (elapsed % duration.as_secs_f32()) / duration.as_secs_f32();
  window.request_animation_frame();
  easing.sample(phase).clamp(0., 1.)
}

#[derive(Clone, Copy)]
pub struct SwapPreset {
  pub reverse_on_reentry: bool,
  pub enter_y: f32,
  pub exit_y: f32,
  pub enter_blur: f32,
  pub exit_blur: f32,
  pub duration: Duration,
  pub exit_opacity_duration: Duration,
  pub bezier: (f32, f32, f32, f32),
}

impl SwapPreset {
  fn ease(self, progress: f32) -> f32 {
    let (x1, y1, x2, y2) = self.bezier;
    Easing::CubicBezier { x1, y1, x2, y2 }.sample(progress)
  }
}

pub const PILL_SWAP: SwapPreset = SwapPreset {
  reverse_on_reentry: false,
  enter_y: 18.,
  exit_y: -18.,
  enter_blur: 0.,
  exit_blur: 0.,
  duration: Duration::from_millis(280),
  exit_opacity_duration: Duration::from_millis(120),
  bezier: (0.22, 1., 0.36, 1.),
};

/// Destructive confirmations roll down; plain pills and menus keep their own direction.
pub const CONFIRM_SWAP: SwapPreset = SwapPreset {
  reverse_on_reentry: true,
  enter_y: -18.,
  exit_y: 18.,
  enter_blur: 0.6,
  exit_blur: 0.8,
  ..PILL_SWAP
};

pub const ROW_DESC_SWAP: SwapPreset = SwapPreset {
  reverse_on_reentry: false,
  enter_y: 30.,
  exit_y: -12.,
  enter_blur: 0.6,
  exit_blur: 0.8,
  duration: Duration::from_millis(450),
  exit_opacity_duration: Duration::from_millis(450),
  bezier: (0.22, 1., 0.36, 1.),
};

#[derive(Clone, Debug, PartialEq)]
pub struct SwapLayer {
  pub text: SharedString,
  pub frame: Frame,
  pub exiting: bool,
}

#[derive(Clone)]
struct ExitingSwap {
  key: u64,
  text: SharedString,
  from: Frame,
  started_at: Instant,
}

#[derive(Clone)]
struct SwapState {
  key: u64,
  text: SharedString,
  entered_at: Option<(Instant, Frame)>,
  exiting: Vec<ExitingSwap>,
}

impl SwapState {
  fn settled(key: u64, text: SharedString) -> Self {
    Self {
      key,
      text,
      entered_at: None,
      exiting: Vec::new(),
    }
  }

  fn settled_on(&self, key: u64, text: &SharedString) -> bool {
    self.key == key && &self.text == text && self.entered_at.is_none() && self.exiting.is_empty()
  }

  fn entering_frame(&self, now: Instant, preset: SwapPreset) -> (Frame, bool) {
    let Some((start, from)) = self.entered_at else {
      return (Frame::VISIBLE, false);
    };
    let elapsed = now.saturating_duration_since(start);
    if elapsed >= preset.duration || preset.duration.is_zero() {
      return (Frame::VISIBLE, false);
    }
    let progress = elapsed.as_secs_f32() / preset.duration.as_secs_f32();
    let eased = preset.ease(progress);
    (
      Frame {
        y: from.y * (1. - eased),
        opacity: (from.opacity + (1. - from.opacity) * eased).clamp(0., 1.),
        blur: (from.blur * (1. - eased)).clamp(0., 1.),
        ..Frame::VISIBLE
      },
      true,
    )
  }

  fn update(
    &mut self,
    key: u64,
    text: SharedString,
    preset: SwapPreset,
    now: Instant,
    animate: bool,
  ) -> (Vec<SwapLayer>, bool) {
    if !animate {
      self.key = key;
      self.text = text.clone();
      self.entered_at = None;
      self.exiting.clear();
      return (
        vec![SwapLayer {
          text,
          frame: Frame::VISIBLE,
          exiting: false,
        }],
        false,
      );
    }

    let changed = self.key != key;
    if changed {
      let (live, _) = self.entering_frame(now, preset);
      if live.opacity > 0.01 {
        self.exiting.push(ExitingSwap {
          key: self.key,
          text: std::mem::take(&mut self.text),
          from: live,
          started_at: now,
        });
        if self.exiting.len() > 4 {
          let drop = self.exiting.len() - 4;
          self.exiting.drain(..drop);
        }
      }
      self.key = key;
      self.text = text;
      self.entered_at = Some((
        now,
        Frame {
          y: preset.enter_y,
          opacity: 0.,
          blur: preset.enter_blur,
          ..Frame::VISIBLE
        },
      ));
    } else {
      self.text = text;
    }

    let exit_total = preset.duration.max(preset.exit_opacity_duration);
    let mut layers = Vec::with_capacity(self.exiting.len() + 1);
    self.exiting.retain(|item| {
      let elapsed = now.saturating_duration_since(item.started_at);
      if elapsed >= exit_total || exit_total.is_zero() {
        return false;
      }
      let pos_p = if preset.duration.is_zero() {
        1.
      } else {
        (elapsed.as_secs_f32() / preset.duration.as_secs_f32()).min(1.)
      };
      let op_p = if preset.exit_opacity_duration.is_zero() {
        1.
      } else {
        (elapsed.as_secs_f32() / preset.exit_opacity_duration.as_secs_f32()).min(1.)
      };
      let pos = preset.ease(pos_p);
      let fade = preset.ease(op_p).clamp(0., 1.);
      let opacity = (item.from.opacity * (1. - fade)).clamp(0., 1.);
      if opacity > 0.005 {
        let frame = Frame {
          y: item.from.y + (preset.exit_y - item.from.y) * pos,
          opacity,
          blur: (item.from.blur + (preset.exit_blur - item.from.blur) * pos).clamp(0., 1.),
          ..Frame::VISIBLE
        };
        // Reuse a still-visible outgoing label on a quick leave/re-entry.
        if changed && preset.reverse_on_reentry && item.key == key && item.text == self.text {
          self.entered_at = Some((now, frame));
          return false;
        }
        layers.push(SwapLayer {
          text: item.text.clone(),
          frame,
          exiting: true,
        });
      }
      true
    });

    let (current_frame, entering) = self.entering_frame(now, preset);
    if !entering {
      self.entered_at = None;
    }
    layers.push(SwapLayer {
      text: self.text.clone(),
      frame: current_frame,
      exiting: false,
    });
    let running = entering || !self.exiting.is_empty();
    (layers, running)
  }
}

pub struct TextSwap;

impl TextSwap {
  pub fn sample(
    id: impl Into<TransitionId>,
    key: u64,
    text: impl Into<SharedString>,
    preset: SwapPreset,
    animate: bool,
    window: &mut Window,
    cx: &mut App,
  ) -> Vec<SwapLayer> {
    let text = text.into();
    let element_id: ElementId = id.into().into();
    let state =
      window.use_keyed_state(element_id, cx, |_, _| SwapState::settled(key, text.clone()));
    // Every visible description is sampled during scroll. Don't clone its
    // tracks and write the same keyed state back for an unchanged label.
    if state.read(cx).settled_on(key, &text) {
      return vec![SwapLayer {
        text,
        frame: Frame::VISIBLE,
        exiting: false,
      }];
    }
    let now = cx.background_executor().now();
    let (layers, running) = state.update(cx, |slot, cx| {
      slot.update(key, text, preset, now, animate && !cx.reduce_motion())
    });
    if running {
      window.request_animation_frame();
    }
    layers
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use gpui::rgba;

  #[test]
  fn confirmation_rolls_down_and_reverses_without_duplicate_labels() {
    let now = Instant::now();
    let mut swap = SwapState::settled(0, "1 GB".into());
    assert!(swap.settled_on(0, &"1 GB".into()));
    assert!(!swap.settled_on(0, &"2 GB".into()));
    assert!(!swap.settled_on(1, &"1 GB".into()));
    swap.update(1, "Clear".into(), CONFIRM_SWAP, now, true);
    assert!(!swap.settled_on(1, &"Clear".into()));
    let mid = now + Duration::from_millis(32);
    let (layers, _) = swap.update(1, "Clear".into(), CONFIRM_SWAP, mid, true);
    assert_eq!(layers.len(), 2);
    assert!(layers[0].frame.y > 0. && layers[0].frame.blur > 0.);
    assert!(layers[1].frame.y < 0. && layers[1].frame.blur > 0.);
    let (back, _) = swap.update(0, "1 GB".into(), CONFIRM_SWAP, mid, true);
    assert_eq!(back.len(), 2);
    assert_eq!(back[1].frame, layers[0].frame);
    let (settled, running) = swap.update(
      0,
      "1 GB".into(),
      CONFIRM_SWAP,
      mid + CONFIRM_SWAP.duration,
      true,
    );
    assert!(!running);
    assert_eq!(settled[0].frame, Frame::VISIBLE);
    assert!(swap.settled_on(0, &"1 GB".into()));
    let (instant, running) = swap.update(
      2,
      "Clear 1 GB".into(),
      CONFIRM_SWAP,
      mid + CONFIRM_SWAP.duration,
      false,
    );
    assert!(!running);
    assert_eq!(instant[0].frame, Frame::VISIBLE);
  }

  #[test]
  fn swap_starts_settled_and_animates_mode_changes_without_restarting_on_text_updates() {
    let start = Instant::now();
    let mut swap = SwapState::settled(0, "0 B".into());
    let (layers, running) = swap.update(0, "12.3 MB".into(), PILL_SWAP, start, true);
    assert!(!running);
    assert_eq!(layers.len(), 1);
    assert_eq!(layers[0].text.as_ref(), "12.3 MB");
    assert_eq!(layers[0].frame, Frame::VISIBLE);

    let (layers, running) = swap.update(1, "Clear".into(), PILL_SWAP, start, true);
    assert!(running);
    assert_eq!(layers.len(), 2);
    assert!(layers[0].exiting);
    assert_eq!(layers[0].text.as_ref(), "12.3 MB");
    assert_eq!(layers[1].text.as_ref(), "Clear");
    assert_eq!(layers[1].frame.y, PILL_SWAP.enter_y);

    let mid = start + Duration::from_millis(60);
    let (layers, running) = swap.update(1, "Clear".into(), PILL_SWAP, mid, true);
    assert!(running);
    assert_eq!(layers.len(), 2);
    assert!(layers[0].frame.y < 0. && layers[0].frame.opacity < 1.);
    assert!(layers[1].frame.y > 0. && layers[1].frame.y < PILL_SWAP.enter_y);

    // Exiting opacity finishes before the full slide duration.
    let late = start + Duration::from_millis(140);
    let (layers, running) = swap.update(1, "Clear".into(), PILL_SWAP, late, true);
    assert!(running);
    assert_eq!(layers.len(), 1);
    assert!(!layers[0].exiting);

    let done = start + PILL_SWAP.duration;
    let (layers, running) = swap.update(1, "Clear".into(), PILL_SWAP, done, true);
    assert!(!running);
    assert_eq!(layers.len(), 1);
    assert_eq!(layers[0].frame, Frame::VISIBLE);
  }

  #[test]
  fn color_mix_clamps_overshoot_values() {
    let a = rgba(0x00000000);
    let b = rgba(0xffffffff);
    assert_eq!(color_mix(a, b, 1.3), b);
    assert_eq!(color_mix(a, b, -0.2), a);
  }
}

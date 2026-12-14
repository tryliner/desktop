//! Native WaveGlyph dot matrix. Geometry and timing follow Electron's Home hero.
use std::{
  cell::RefCell,
  rc::Rc,
  time::{Duration, Instant},
};

use gpui::{App, Bounds, Canvas, Path, PathBuilder, Pixels, Rgba, Window, canvas, point, px};

const BAYER: [[u8; 4]; 4] = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const CELL: f32 = 5.;
const ACTIVE: Duration = Duration::from_nanos(1_000_000_000 / 30);
const IDLE: Duration = Duration::from_nanos(1_000_000_000 / 15);

#[derive(Clone, Copy, Default)]
struct Motion {
  phase: f32,
  energy: f32,
  hover: f32,
}

impl Motion {
  fn step(&mut self, dt: Duration, playing: bool, hovered: bool) {
    let dt = dt.as_secs_f32().min(0.05);
    self.energy += ((if playing { 1. } else { 0. }) - self.energy) * (dt * 5.).min(1.);
    self.hover += ((if hovered { 1. } else { 0. }) - self.hover) * (dt * 8.).min(1.);
    self.phase += dt * (0.75 + self.energy * 1.15 + self.hover * 0.35);
  }

  fn interval(self, playing: bool, hovered: bool) -> Duration {
    if playing || hovered || self.energy > 0.05 {
      ACTIVE
    } else {
      IDLE
    }
  }
}

pub(super) type Glyph = Rc<RefCell<GlyphState>>;

#[derive(Default)]
pub(super) struct GlyphState {
  motion: Motion,
  sampled: Option<Instant>,
  pending: bool,
  cached: Option<(Bounds<Pixels>, f32, [Option<Path>; 8])>,
}

pub(super) fn element(
  state: Glyph,
  dark: bool,
  tint: Rgba,
  playing: bool,
  hovered: bool,
  live: bool,
  scale: f32,
) -> Canvas<()> {
  canvas(
    |_, _, _| (),
    move |bounds, (), window, cx| {
      let visible = bounds.size.width > px(1.)
        && bounds.size.height > px(1.)
        && window.content_mask().bounds.intersects(&bounds);
      if !visible {
        state.borrow_mut().sampled = None;
        return;
      }
      let animate = live && !cx.reduce_motion() && window.is_window_active();
      let now = cx.background_executor().now();
      let mut glyph = state.borrow_mut();
      let interval = glyph.motion.interval(playing, hovered);
      let mut changed = false;
      if animate {
        if let Some(last) = glyph.sampled {
          let elapsed = now.saturating_duration_since(last);
          if elapsed >= interval {
            glyph.motion.step(elapsed, playing, hovered);
            glyph.sampled = Some(now);
            changed = true;
          }
        } else {
          glyph.sampled = Some(now);
        }
      } else {
        glyph.sampled = None;
      }
      if changed
        || glyph
          .cached
          .as_ref()
          .is_none_or(|(b, zoom, _)| *b != bounds || *zoom != scale)
      {
        glyph.cached = Some((bounds, scale, paths(bounds, glyph.motion, scale)));
      }
      if let Some((_, _, paths)) = &glyph.cached {
        for (i, path) in paths.iter().enumerate() {
          if let Some(path) = path {
            let intensity = (i as f32 + 0.5) / 8.;
            let a = if dark {
              0.32 + intensity * 0.68
            } else {
              0.48 + intensity * 0.52
            };
            window.paint_path(
              path.clone(),
              Rgba {
                a: tint.a * a,
                ..tint
              },
            );
          }
        }
      }
      if animate && !glyph.pending {
        glyph.pending = true;
        let wait =
          interval.saturating_sub(now.saturating_duration_since(glyph.sampled.unwrap_or(now)));
        queue_frame(&state, wait, window, cx);
      }
    },
  )
}

fn queue_frame(state: &Glyph, wait: Duration, window: &Window, cx: &App) {
  let state = Rc::downgrade(state);
  let timer = cx.background_executor().timer(wait);
  window
    .spawn(cx, async move |cx| {
      timer.await;
      let Some(state) = state.upgrade() else { return };
      state.borrow_mut().pending = false;
      let _ = cx.update(|window, cx| {
        if window.is_window_active() && !cx.reduce_motion() {
          window.refresh();
        }
      });
    })
    .detach();
}

fn dots(w: f32, h: f32, m: Motion, mut dot: impl FnMut(f32, f32, f32, usize)) {
  let cols = (w / CELL) as usize;
  let rows = (h / CELL) as usize;
  let offset_x = (w - cols as f32 * CELL) * 0.5 + CELL * 0.5;
  let offset_y = (h - rows as f32 * CELL) * 0.5 + CELL * 0.5;
  let (rx, ry) = (w * 0.44, h * 0.43);
  let ripple_scale = rx.min(ry);
  let radius_scale = 1. + m.hover * 0.05 + m.energy * 0.03;
  let wobble = 0.075 + m.energy * 0.045 + m.hover * 0.02;
  for row in 0..rows {
    let y = offset_y + row as f32 * CELL;
    let dy = y - h * 0.5;
    let ny = dy / (ry * radius_scale);
    for col in 0..cols {
      let x = offset_x + col as f32 * CELL;
      let dx = x - w * 0.52;
      let nx = dx / (rx * radius_scale);
      let distance = nx.hypot(ny);
      if distance > 1.12 {
        continue;
      }
      let angle = ny.atan2(nx);
      let contour = 1.
        + wobble * (2. * angle + m.phase * 0.9).sin()
        + wobble * 0.6 * (3. * angle - m.phase * 1.15).cos();
      let norm = distance / contour;
      if norm > 1.05 {
        continue;
      }
      let iso = dx.hypot(dy) / ripple_scale;
      let ripple =
        0.5 + 0.5 * (iso * 6.2 - m.phase * 2.1 + (angle * 2. - m.phase * 0.8).sin() * 0.9).sin();
      let edge = (1. - norm.powf(2.2)).max(0.);
      let ring = (-((norm - 0.66) / 0.22).powi(2)).exp();
      let intensity = (edge * (0.48 + 0.52 * ripple) + ring * (0.28 + 0.18 * m.energy)).min(1.);
      let threshold = (f32::from(BAYER[row & 3][col & 3]) + 0.5) / 16.;
      if intensity > threshold * 0.82 {
        dot(
          x,
          y,
          0.75 + intensity * 1.25,
          ((intensity * 8.) as usize).min(7),
        );
      }
    }
  }
}

fn paths(bounds: Bounds<Pixels>, motion: Motion, scale: f32) -> [Option<Path>; 8] {
  let mut levels = std::array::from_fn::<_, 8, _>(|_| PathBuilder::fill());
  dots(
    f32::from(bounds.size.width).round(),
    f32::from(bounds.size.height).round(),
    motion,
    |x, y, r, level| {
      let center = bounds.center();
      let p = |dx, dy| {
        let v = bounds.origin + point(px(x + dx), px(y + dy)) - center;
        center + point(v.x * scale, v.y * scale)
      };
      let radii = point(px(r * scale), px(r * scale));
      let level = &mut levels[level];
      level.move_to(p(r, 0.));
      level.arc_to(radii, px(0.), false, true, p(-r, 0.));
      level.arc_to(radii, px(0.), false, true, p(r, 0.));
      level.close();
    },
  );
  levels.map(|level| level.build().ok())
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn reference_grid_is_stable_and_responds_to_hover() {
    fn sample(m: Motion) -> Vec<(f32, f32, f32, usize)> {
      let mut result = Vec::new();
      dots(390., 210., m, |x, y, radius, level| {
        result.push((x, y, radius, level))
      });
      result
    }
    let mut m = Motion::default();
    let still = sample(m);
    assert!((700..2400).contains(&still.len()));
    assert_eq!(still, sample(m));
    assert!(still.iter().all(|&(x, y, r, k)| x.fract() == 0.5
      && y.fract() == 0.5
      && r > 0.75
      && r <= 2.
      && k < 8));
    assert_eq!(m.interval(false, false), IDLE);
    m.step(Duration::from_millis(32), true, true);
    assert_ne!(still, sample(m));
    assert!(m.energy > 0. && m.hover > 0.);
    assert_eq!(m.interval(false, false), ACTIVE);
  }
}
